import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';
import { PaginatedResult } from '../common/interfaces/paginated-result.interface';
import { RedisService } from '../redis/redis.service';
import { CreateProductDto } from './dto/create-product.dto';
import {
  DEFAULT_PRODUCT_LIMIT,
  DEFAULT_PRODUCT_PAGE,
  ListProductsQueryDto,
} from './dto/list-products-query.dto';
import { UpdateProductDto } from './dto/update-product.dto';
import {
  CollectionImage,
  CollectionImageDocument,
} from './entities/collection-image.entity';
import {
  ProductImage,
  ProductImageDocument,
} from './entities/product-image.entity';
import { Product, ProductDocument } from './entities/product.entity';

type PlainRecord = Record<string, unknown>;
type PositionedImageDto = { url: string; color: string; position?: number };
type PositionedImageDocument = {
  product: Types.ObjectId;
  toJSON(): unknown;
};
type PositionedImageModel = Model<PositionedImageDocument>;

const PRODUCT_LIST_CACHE_PREFIX = 'products:list:';
const PRODUCT_IMAGES_CACHE_PREFIX = 'products:images:';
const PRODUCT_COLLECTION_IMAGES_CACHE_PREFIX = 'products:collectionImages:';
const DEFAULT_PRODUCT_CACHE_TTL_SECONDS = 300;

@Injectable()
export class ProductsService {
  private readonly cacheTtlSeconds: number;

  constructor(
    @InjectModel(Product.name)
    private readonly productModel: Model<ProductDocument>,
    @InjectModel(ProductImage.name)
    private readonly productImageModel: Model<ProductImageDocument>,
    @InjectModel(CollectionImage.name)
    private readonly collectionImageModel: Model<CollectionImageDocument>,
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

  async create(createProductDto: CreateProductDto): Promise<ProductDocument> {
    this.assertValidPreOrder(
      createProductDto.isPreOrder,
      createProductDto.preOrderAvailableDate,
    );

    const { images, collectionImages, ...productData } = createProductDto;
    const product = new this.productModel({
      ...productData,
      isNew: createProductDto.isNew ?? false,
      stock: createProductDto.stock ?? 0,
    });
    const savedProduct = await product.save();

    if (images?.length) {
      await this.replaceRelatedImages(
        this.productImageModel,
        product._id,
        images,
      );
    }

    if (collectionImages?.length) {
      await this.replaceRelatedImages(
        this.collectionImageModel,
        product._id,
        collectionImages,
      );
    }

    await this.invalidateListCache();

    return savedProduct;
  }

  async findAll(
    query: ListProductsQueryDto = {},
  ): Promise<PaginatedResult<PlainRecord>> {
    const page = query.page ?? DEFAULT_PRODUCT_PAGE;
    const limit = query.limit ?? DEFAULT_PRODUCT_LIMIT;
    const cacheKey = this.listCacheKey(page, limit);

    const cached =
      await this.redisService.getJson<PaginatedResult<PlainRecord>>(cacheKey);
    if (cached) {
      return cached;
    }

    const skip = (page - 1) * limit;
    const [data, total] = await Promise.all([
      this.productModel
        .find()
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit)
        .exec(),
      this.productModel.countDocuments().exec(),
    ]);

    const result: PaginatedResult<PlainRecord> = {
      data: data.map((product) => product.toJSON() as unknown as PlainRecord),
      meta: {
        page,
        limit,
        total,
        totalPages: total === 0 ? 0 : Math.ceil(total / limit),
      },
    };

    await this.redisService.setJson(cacheKey, result, this.cacheTtlSeconds);

    return result;
  }

  async findOne(id: string): Promise<ProductDocument> {
    const product = await this.productModel.findById(id).exec();

    if (!product) {
      throw new NotFoundException(`Product with id "${id}" not found`);
    }

    return product;
  }

  async update(
    id: string,
    updateProductDto: UpdateProductDto,
  ): Promise<ProductDocument> {
    const { images, collectionImages, ...productData } = updateProductDto;

    if (
      productData.isPreOrder !== undefined ||
      productData.preOrderAvailableDate !== undefined
    ) {
      const existing = await this.productModel.findById(id).exec();

      if (!existing) {
        throw new NotFoundException(`Product with id "${id}" not found`);
      }

      this.assertValidPreOrder(
        productData.isPreOrder ?? existing.isPreOrder,
        productData.preOrderAvailableDate ?? existing.preOrderAvailableDate,
      );
    }

    const product = await this.productModel
      .findByIdAndUpdate(id, productData, { new: true })
      .exec();

    if (!product) {
      throw new NotFoundException(`Product with id "${id}" not found`);
    }

    if (images) {
      await this.replaceRelatedImages(
        this.productImageModel,
        product._id,
        images,
      );
    }

    if (collectionImages) {
      await this.replaceRelatedImages(
        this.collectionImageModel,
        product._id,
        collectionImages,
      );
    }

    await Promise.all([
      this.invalidateListCache(),
      this.invalidateImagesCache(id),
      this.invalidateCollectionImagesCache(id),
    ]);

    return product;
  }

  async findImagesByProduct(productId: string): Promise<PlainRecord[]> {
    return this.findRelatedImagesByProduct(
      this.productImageModel,
      PRODUCT_IMAGES_CACHE_PREFIX,
      productId,
    );
  }

  async findImagesByProducts(
    productIds: string[],
  ): Promise<Map<string, PlainRecord[]>> {
    return this.findRelatedImagesByProducts(
      this.productImageModel,
      PRODUCT_IMAGES_CACHE_PREFIX,
      productIds,
    );
  }

  async findCollectionImagesByProduct(
    productId: string,
  ): Promise<PlainRecord[]> {
    return this.findRelatedImagesByProduct(
      this.collectionImageModel,
      PRODUCT_COLLECTION_IMAGES_CACHE_PREFIX,
      productId,
    );
  }

  async findCollectionImagesByProducts(
    productIds: string[],
  ): Promise<Map<string, PlainRecord[]>> {
    return this.findRelatedImagesByProducts(
      this.collectionImageModel,
      PRODUCT_COLLECTION_IMAGES_CACHE_PREFIX,
      productIds,
    );
  }

  async remove(id: string): Promise<void> {
    const result = await this.productModel.findByIdAndDelete(id).exec();

    if (!result) {
      throw new NotFoundException(`Product with id "${id}" not found`);
    }

    const productId = new Types.ObjectId(id);
    await Promise.all([
      this.productImageModel.deleteMany({ product: productId }).exec(),
      this.collectionImageModel.deleteMany({ product: productId }).exec(),
    ]);

    await Promise.all([
      this.invalidateListCache(),
      this.invalidateImagesCache(id),
      this.invalidateCollectionImagesCache(id),
    ]);
  }

  private async findRelatedImagesByProduct(
    model: PositionedImageModel,
    cachePrefix: string,
    productId: string,
  ): Promise<PlainRecord[]> {
    const cacheKey = `${cachePrefix}${productId}`;
    const cached = await this.redisService.getJson<PlainRecord[]>(cacheKey);
    if (cached) {
      return cached;
    }

    const images = await model
      .find({ product: new Types.ObjectId(productId) })
      .sort({ position: 1 })
      .exec();

    const plainImages = images.map(
      (image) => image.toJSON() as unknown as PlainRecord,
    );
    await this.redisService.setJson(
      cacheKey,
      plainImages,
      this.cacheTtlSeconds,
    );

    return plainImages;
  }

  private async findRelatedImagesByProducts(
    model: PositionedImageModel,
    cachePrefix: string,
    productIds: string[],
  ): Promise<Map<string, PlainRecord[]>> {
    const imagesByProduct = new Map<string, PlainRecord[]>();

    if (!productIds.length) {
      return imagesByProduct;
    }

    const keys = productIds.map((id) => `${cachePrefix}${id}`);
    const cachedValues = await this.redisService.mgetJson<PlainRecord[]>(keys);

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
      const objectIds = idsNeedingFetch.map((id) => new Types.ObjectId(id));
      const images = await model
        .find({ product: { $in: objectIds } })
        .sort({ position: 1 })
        .exec();

      const freshByProduct = new Map<string, PlainRecord[]>();
      for (const image of images) {
        const plain = image.toJSON() as unknown as PlainRecord;
        const key = image.product.toString();
        const existing = freshByProduct.get(key);
        if (existing) {
          existing.push(plain);
        } else {
          freshByProduct.set(key, [plain]);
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
    model: PositionedImageModel,
    productId: Types.ObjectId,
    images: PositionedImageDto[],
  ): Promise<void> {
    await model.deleteMany({ product: productId }).exec();

    if (!images.length) {
      return;
    }

    await model.insertMany(
      images.map((image, index) => ({
        product: productId,
        url: image.url,
        color: image.color,
        position: image.position ?? index,
      })),
    );
  }

  private assertValidPreOrder(
    isPreOrder: boolean | undefined,
    preOrderAvailableDate: Date | string | undefined,
  ): void {
    if (!isPreOrder) {
      return;
    }

    if (!preOrderAvailableDate) {
      throw new BadRequestException(
        'preOrderAvailableDate is required when isPreOrder is true',
      );
    }

    const date = new Date(preOrderAvailableDate);
    if (Number.isNaN(date.getTime()) || date.getTime() <= Date.now()) {
      throw new BadRequestException(
        'preOrderAvailableDate must be a future date',
      );
    }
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
