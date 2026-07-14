import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';
import { PaginatedResult } from '../common/interfaces/paginated-result.interface';
import { CreateProductDto } from './dto/create-product.dto';
import {
  DEFAULT_PRODUCT_LIMIT,
  DEFAULT_PRODUCT_PAGE,
  ListProductsQueryDto,
} from './dto/list-products-query.dto';
import { ProductImageDto } from './dto/product-image.dto';
import { UpdateProductDto } from './dto/update-product.dto';
import {
  ProductImage,
  ProductImageDocument,
} from './entities/product-image.entity';
import { Product, ProductDocument } from './entities/product.entity';

@Injectable()
export class ProductsService {
  constructor(
    @InjectModel(Product.name)
    private readonly productModel: Model<ProductDocument>,
    @InjectModel(ProductImage.name)
    private readonly productImageModel: Model<ProductImageDocument>,
  ) {}

  async create(createProductDto: CreateProductDto): Promise<ProductDocument> {
    const { images, ...productData } = createProductDto;
    const product = new this.productModel({
      ...productData,
      isNew: createProductDto.isNew ?? false,
      stock: createProductDto.stock ?? 0,
    });
    const savedProduct = await product.save();

    if (images?.length) {
      await this.replaceImages(product._id, images);
    }

    return savedProduct;
  }

  async findAll(
    query: ListProductsQueryDto = {},
  ): Promise<PaginatedResult<ProductDocument>> {
    const page = query.page ?? DEFAULT_PRODUCT_PAGE;
    const limit = query.limit ?? DEFAULT_PRODUCT_LIMIT;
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

    return {
      data,
      meta: {
        page,
        limit,
        total,
        totalPages: total === 0 ? 0 : Math.ceil(total / limit),
      },
    };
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
    const { images, ...productData } = updateProductDto;
    const product = await this.productModel
      .findByIdAndUpdate(id, productData, { new: true })
      .exec();

    if (!product) {
      throw new NotFoundException(`Product with id "${id}" not found`);
    }

    if (images) {
      await this.replaceImages(product._id, images);
    }

    return product;
  }

  async findImagesByProduct(
    productId: string,
  ): Promise<ProductImageDocument[]> {
    return this.productImageModel
      .find({ product: new Types.ObjectId(productId) })
      .sort({ position: 1 })
      .exec();
  }

  async remove(id: string): Promise<void> {
    const result = await this.productModel.findByIdAndDelete(id).exec();

    if (!result) {
      throw new NotFoundException(`Product with id "${id}" not found`);
    }

    await this.productImageModel
      .deleteMany({ product: new Types.ObjectId(id) })
      .exec();
  }

  private async replaceImages(
    productId: Types.ObjectId,
    images: ProductImageDto[],
  ): Promise<void> {
    await this.productImageModel.deleteMany({ product: productId }).exec();

    if (!images.length) {
      return;
    }

    await this.productImageModel.insertMany(
      images.map((image, index) => ({
        product: productId,
        url: image.url,
        color: image.color,
        position: image.position ?? index,
      })),
    );
  }
}
