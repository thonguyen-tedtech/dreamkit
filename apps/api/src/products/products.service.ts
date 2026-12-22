import { Injectable, NotFoundException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectRepository } from '@nestjs/typeorm';
import { EntityManager, In, Repository } from 'typeorm';
import { PaginatedResult } from '../common/interfaces/paginated-result.interface';
import { toPaginatedResult } from '../common/pagination.util';
import { RedisService } from '../redis/redis.service';
import { CreateProductDto } from './dto/create-product.dto';
import {
  DEFAULT_PRODUCT_LIMIT,
  DEFAULT_PRODUCT_PAGE,
  ListProductsQueryDto,
} from './dto/list-products-query.dto';
import { UpdateProductDto } from './dto/update-product.dto';
import { CollectionImage } from './entities/collection-image.entity';
import { ProductImage } from './entities/product-image.entity';
import { Product } from './entities/product.entity';

type PositionedImageDto = { url: string; color: string; position?: number };
type PositionedImage = ProductImage | CollectionImage;
type PositionedImageRepository = Repository<PositionedImage>;

const PRODUCT_LIST_CACHE_PREFIX = 'products:list:';
const PRODUCT_IMAGES_CACHE_PREFIX = 'products:images:';
const PRODUCT_COLLECTION_IMAGES_CACHE_PREFIX = 'products:collectionImages:';
const DEFAULT_PRODUCT_CACHE_TTL_SECONDS = 300;

@Injectable()
export class ProductsService {
  private readonly cacheTtlSeconds: number;

  constructor(
    @InjectRepository(Product)
    private readonly productRepository: Repository<Product>,
    @InjectRepository(ProductImage)
    private readonly productImageRepository: Repository<ProductImage>,
    @InjectRepository(CollectionImage)
    private readonly collectionImageRepository: Repository<CollectionImage>,
    private readonly redisService: RedisService,
    configService: ConfigService,
  ) {
    this.cacheTtlSeconds = Number(
      configService.get<string>(
        'PRODUCT_CACHE_TTL_SECONDS',
        String(DEFAULT_PRODUCT_CACHE_TTL_SECONDS),
      ),
    );
  }

  async create(createProductDto: CreateProductDto): Promise<Product> {
    const { images, collectionImages, ...productData } = createProductDto;
    const savedProduct = await this.productRepository.save(
      this.productRepository.create({
        ...productData,
        isNew: createProductDto.isNew ?? false,
        stock: createProductDto.stock ?? 0,
      }),
    );

    if (images?.length) {
      await this.replaceRelatedImages(
        this.productImageRepository,
        savedProduct.id,
        images,
      );
    }

    if (collectionImages?.length) {
      await this.replaceRelatedImages(
        this.collectionImageRepository,
        savedProduct.id,
        collectionImages,
      );
    }

    await this.invalidateListCache();

    return savedProduct;
  }

  async findAll(
    query: ListProductsQueryDto = {},
  ): Promise<PaginatedResult<Product>> {
    const page = query.page ?? DEFAULT_PRODUCT_PAGE;
    const limit = query.limit ?? DEFAULT_PRODUCT_LIMIT;
    const cacheKey = this.listCacheKey(page, limit);

    const cached =
      await this.redisService.getJson<PaginatedResult<Product>>(cacheKey);
    if (cached) {
      return cached;
    }

    const [data, total] = await this.productRepository.findAndCount({
      order: { createdAt: 'DESC' },
      skip: (page - 1) * limit,
      take: limit,
    });

    const result = toPaginatedResult(data, total, page, limit);

    await this.redisService.setJson(cacheKey, result, this.cacheTtlSeconds);

    return result;
  }

  async findOne(id: string, manager?: EntityManager): Promise<Product> {
    const repository = manager
      ? manager.getRepository(Product)
      : this.productRepository;
    const product = await repository.findOneBy({ id });

    if (!product) {
      throw new NotFoundException(`Product with id "${id}" not found`);
    }

    return product;
  }

  async update(
    id: string,
    updateProductDto: UpdateProductDto,
  ): Promise<Product> {
    const { images, collectionImages, ...productData } = updateProductDto;

    const product = await this.findOne(id);
    Object.assign(product, productData);
    const savedProduct = await this.productRepository.save(product);

    if (images) {
      await this.replaceRelatedImages(this.productImageRepository, id, images);
    }

    if (collectionImages) {
      await this.replaceRelatedImages(
        this.collectionImageRepository,
        id,
        collectionImages,
      );
    }

    await this.invalidateProductCaches(id);

    return savedProduct;
  }

  /**
   * Atomically decrements stock only when enough is left, so two concurrent
   * orders can never oversell. Returns false when stock was insufficient.
   * Callers must invalidate caches (see `invalidateProductCaches`) once the
   * surrounding transaction commits.
   */
  async decrementStock(
    id: string,
    quantity: number,
    manager: EntityManager,
  ): Promise<boolean> {
    const result = await manager
      .createQueryBuilder()
      .update(Product)
      .set({ stock: () => `"stock" - :quantity` })
      .where('id = :id AND stock >= :quantity', { id, quantity })
      .execute();

    return (result.affected ?? 0) > 0;
  }

  async findImagesByProduct(productId: string): Promise<PositionedImage[]> {
    return this.findRelatedImagesByProduct(
      this.productImageRepository,
      PRODUCT_IMAGES_CACHE_PREFIX,
      productId,
    );
  }

  async findImagesByProducts(
    productIds: string[],
  ): Promise<Map<string, PositionedImage[]>> {
    return this.findRelatedImagesByProducts(
      this.productImageRepository,
      PRODUCT_IMAGES_CACHE_PREFIX,
      productIds,
    );
  }

  async findCollectionImagesByProduct(
    productId: string,
  ): Promise<PositionedImage[]> {
    return this.findRelatedImagesByProduct(
      this.collectionImageRepository,
      PRODUCT_COLLECTION_IMAGES_CACHE_PREFIX,
      productId,
    );
  }

  async findCollectionImagesByProducts(
    productIds: string[],
  ): Promise<Map<string, PositionedImage[]>> {
    return this.findRelatedImagesByProducts(
      this.collectionImageRepository,
      PRODUCT_COLLECTION_IMAGES_CACHE_PREFIX,
      productIds,
    );
  }

  async remove(id: string): Promise<void> {
    // product_images / collection_images rows go with it (ON DELETE CASCADE).
    const result = await this.productRepository.delete({ id });

    if (!result.affected) {
      throw new NotFoundException(`Product with id "${id}" not found`);
    }

    await this.invalidateProductCaches(id);
  }

  async invalidateProductCaches(...productIds: string[]): Promise<void> {
    await Promise.all([
      this.invalidateListCache(),
      ...productIds.flatMap((productId) => [
        this.invalidateImagesCache(productId),
        this.invalidateCollectionImagesCache(productId),
      ]),
    ]);
  }

  private async findRelatedImagesByProduct(
    repository: PositionedImageRepository,
    cachePrefix: string,
    productId: string,
  ): Promise<PositionedImage[]> {
    const cacheKey = `${cachePrefix}${productId}`;
    const cached = await this.redisService.getJson<PositionedImage[]>(cacheKey);
    if (cached) {
      return cached;
    }

    const images = await repository.find({
      where: { productId },
      order: { position: 'ASC' },
    });

    await this.redisService.setJson(cacheKey, images, this.cacheTtlSeconds);

    return images;
  }

  private async findRelatedImagesByProducts(
    repository: PositionedImageRepository,
    cachePrefix: string,
    productIds: string[],
  ): Promise<Map<string, PositionedImage[]>> {
    const imagesByProduct = new Map<string, PositionedImage[]>();

    if (!productIds.length) {
      return imagesByProduct;
    }

    const keys = productIds.map((id) => `${cachePrefix}${id}`);
    const cachedValues =
      await this.redisService.mgetJson<PositionedImage[]>(keys);

    const idsNeedingFetch: string[] = [];
    productIds.forEach((id, index) => {
      const cached = cachedValues[index];
      if (cached) {
        imagesByProduct.set(id, cached);
      } else {
        idsNeedingFetch.push(id);
      }
    });

    if (idsNeedingFetch.length) {
      const images = await repository.find({
        where: { productId: In(idsNeedingFetch) },
        order: { position: 'ASC' },
      });

      const freshByProduct = new Map<string, PositionedImage[]>();
      for (const image of images) {
        const existing = freshByProduct.get(image.productId);
        if (existing) {
          existing.push(image);
        } else {
          freshByProduct.set(image.productId, [image]);
        }
      }

      await Promise.all(
        idsNeedingFetch.map((id) => {
          const list = freshByProduct.get(id) ?? [];
          imagesByProduct.set(id, list);
          return this.redisService.setJson(
            `${cachePrefix}${id}`,
            list,
            this.cacheTtlSeconds,
          );
        }),
      );
    }

    return imagesByProduct;
  }

  private async replaceRelatedImages(
    repository: PositionedImageRepository,
    productId: string,
    images: PositionedImageDto[],
  ): Promise<void> {
    await repository.delete({ productId });

    if (!images.length) {
      return;
    }

    await repository.insert(
      images.map((image, index) => ({
        productId,
        url: image.url,
        color: image.color,
        position: image.position ?? index,
      })),
    );
  }

  private listCacheKey(page: number, limit: number): string {
    return `${PRODUCT_LIST_CACHE_PREFIX}${page}:${limit}`;
  }

  private async invalidateListCache(): Promise<void> {
    await this.redisService.deleteByPrefix(PRODUCT_LIST_CACHE_PREFIX);
  }

  private async invalidateImagesCache(productId: string): Promise<void> {
    await this.redisService.del(`${PRODUCT_IMAGES_CACHE_PREFIX}${productId}`);
  }

  private async invalidateCollectionImagesCache(
    productId: string,
  ): Promise<void> {
    await this.redisService.del(
      `${PRODUCT_COLLECTION_IMAGES_CACHE_PREFIX}${productId}`,
    );
  }
}
