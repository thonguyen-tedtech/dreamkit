import {
  Controller,
  Get,
  Post,
  Body,
  Patch,
  Param,
  Delete,
  Query,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiCookieAuth,
  ApiCreatedResponse,
  ApiForbiddenResponse,
  ApiNoContentResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { Public } from '../auth/decorators/public.decorator';
import { Roles } from '../auth/decorators/roles.decorator';
import { UserRole } from '../common/enums/user-role.enum';
import { ParseObjectIdPipe } from '../common/pipes/parse-object-id.pipe';
import { BEARER_AUTH_SCHEME, COOKIE_AUTH_SCHEME } from '../swagger';
import { ProductsService } from './products.service';
import { CreateProductDto } from './dto/create-product.dto';
import { ListProductsQueryDto } from './dto/list-products-query.dto';
import { PaginatedProductsResponseDto } from './dto/paginated-products-response.dto';
import { UpdateProductDto } from './dto/update-product.dto';
import { ProductDocument } from './entities/product.entity';

@ApiTags('Products')
@Controller('products')
export class ProductsController {
  constructor(private readonly productsService: ProductsService) {}

  @Roles(UserRole.Admin)
  @ApiBearerAuth(BEARER_AUTH_SCHEME)
  @ApiCookieAuth(COOKIE_AUTH_SCHEME)
  @Post()
  @ApiOperation({ summary: 'Create product (admin)' })
  @ApiCreatedResponse({ description: 'Product created' })
  @ApiUnauthorizedResponse({ description: 'Missing or invalid JWT' })
  @ApiForbiddenResponse({ description: 'Admin role required' })
  async create(@Body() createProductDto: CreateProductDto) {
    const product = await this.productsService.create(createProductDto);
    return this.withImages(product);
  }

  @Public()
  @Get()
  @ApiOperation({
    summary: 'List products (paginated)',
    security: [],
    description:
      'Public catalog list. Supports `page` (default 1) and `limit` (default 20, max 100) query params.',
  })
  @ApiOkResponse({
    description: 'Paginated product list',
    type: PaginatedProductsResponseDto,
  })
  async findAll(@Query() query: ListProductsQueryDto) {
    const result = await this.productsService.findAll(query);
    const productIds = result.data.map((product) => String(product._id));
    const [imagesByProduct, collectionImagesByProduct] = await Promise.all([
      this.productsService.findImagesByProducts(productIds),
      this.productsService.findCollectionImagesByProducts(productIds),
    ]);

    return {
      ...result,
      data: result.data.map((product) => {
        const id = String(product._id);
        return {
          ...product,
          images: imagesByProduct.get(id) ?? [],
          collectionImages: collectionImagesByProduct.get(id) ?? [],
        };
      }),
    };
  }

  @Public()
  @Get(':id')
  @ApiOperation({ summary: 'Get product by id', security: [] })
  @ApiOkResponse({ description: 'Product details' })
  async findOne(@Param('id', ParseObjectIdPipe) id: string) {
    const product = await this.productsService.findOne(id);
    return this.withImages(product);
  }

  @Roles(UserRole.Admin)
  @ApiBearerAuth(BEARER_AUTH_SCHEME)
  @ApiCookieAuth(COOKIE_AUTH_SCHEME)
  @Patch(':id')
  @ApiOperation({ summary: 'Update product (admin)' })
  @ApiOkResponse({ description: 'Updated product' })
  @ApiUnauthorizedResponse({ description: 'Missing or invalid JWT' })
  @ApiForbiddenResponse({ description: 'Admin role required' })
  async update(
    @Param('id', ParseObjectIdPipe) id: string,
    @Body() updateProductDto: UpdateProductDto,
  ) {
    const product = await this.productsService.update(id, updateProductDto);
    return this.withImages(product);
  }

  @Roles(UserRole.Admin)
  @ApiBearerAuth(BEARER_AUTH_SCHEME)
  @ApiCookieAuth(COOKIE_AUTH_SCHEME)
  @Delete(':id')
  @ApiOperation({ summary: 'Delete product (admin)' })
  @ApiNoContentResponse({ description: 'Product deleted' })
  @ApiUnauthorizedResponse({ description: 'Missing or invalid JWT' })
  @ApiForbiddenResponse({ description: 'Admin role required' })
  remove(@Param('id', ParseObjectIdPipe) id: string) {
    return this.productsService.remove(id);
  }

  private async withImages(product: ProductDocument) {
    const [images, collectionImages] = await Promise.all([
      this.productsService.findImagesByProduct(product.id),
      this.productsService.findCollectionImagesByProduct(product.id),
    ]);
    return { ...product.toObject(), images, collectionImages };
  }
}
