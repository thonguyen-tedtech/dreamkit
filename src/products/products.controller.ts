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
  create(@Body() createProductDto: CreateProductDto) {
    return this.productsService.create(createProductDto);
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
  findAll(@Query() query: ListProductsQueryDto) {
    return this.productsService.findAll(query);
  }

  @Public()
  @Get(':id')
  @ApiOperation({ summary: 'Get product by id', security: [] })
  @ApiOkResponse({ description: 'Product details' })
  findOne(@Param('id', ParseObjectIdPipe) id: string) {
    return this.productsService.findOne(id);
  }

  @Roles(UserRole.Admin)
  @ApiBearerAuth(BEARER_AUTH_SCHEME)
  @ApiCookieAuth(COOKIE_AUTH_SCHEME)
  @Patch(':id')
  @ApiOperation({ summary: 'Update product (admin)' })
  @ApiOkResponse({ description: 'Updated product' })
  @ApiUnauthorizedResponse({ description: 'Missing or invalid JWT' })
  @ApiForbiddenResponse({ description: 'Admin role required' })
  update(
    @Param('id', ParseObjectIdPipe) id: string,
    @Body() updateProductDto: UpdateProductDto,
  ) {
    return this.productsService.update(id, updateProductDto);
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
}
