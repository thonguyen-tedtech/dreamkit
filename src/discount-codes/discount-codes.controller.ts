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
  ApiConflictResponse,
  ApiCookieAuth,
  ApiCreatedResponse,
  ApiForbiddenResponse,
  ApiNoContentResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { Roles } from '../auth/decorators/roles.decorator';
import { UserRole } from '../common/enums/user-role.enum';
import { ParseObjectIdPipe } from '../common/pipes/parse-object-id.pipe';
import { BEARER_AUTH_SCHEME, COOKIE_AUTH_SCHEME } from '../swagger';
import { DiscountCodesService } from './discount-codes.service';
import { CreateDiscountCodeDto } from './dto/create-discount-code.dto';
import { ListDiscountCodesQueryDto } from './dto/list-discount-codes-query.dto';
import { PaginatedDiscountCodesResponseDto } from './dto/paginated-discount-codes-response.dto';
import { UpdateDiscountCodeDto } from './dto/update-discount-code.dto';

@Roles(UserRole.Admin)
@ApiTags('DiscountCodes')
@ApiBearerAuth(BEARER_AUTH_SCHEME)
@ApiCookieAuth(COOKIE_AUTH_SCHEME)
@ApiUnauthorizedResponse({ description: 'Missing or invalid JWT' })
@ApiForbiddenResponse({ description: 'Admin role required' })
@Controller('discount-codes')
export class DiscountCodesController {
  constructor(private readonly discountCodesService: DiscountCodesService) {}

  @Post()
  @ApiOperation({ summary: 'Create discount code (admin)' })
  @ApiCreatedResponse({ description: 'Discount code created' })
  @ApiConflictResponse({ description: 'Discount code already exists' })
  create(@Body() createDiscountCodeDto: CreateDiscountCodeDto) {
    return this.discountCodesService.create(createDiscountCodeDto);
  }

  @Get()
  @ApiOperation({ summary: 'List discount codes (admin, paginated)' })
  @ApiOkResponse({
    description: 'Paginated discount code list',
    type: PaginatedDiscountCodesResponseDto,
  })
  findAll(@Query() query: ListDiscountCodesQueryDto) {
    return this.discountCodesService.findAll(query);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get discount code by id (admin)' })
  @ApiOkResponse({ description: 'Discount code details' })
  @ApiNotFoundResponse({ description: 'Discount code not found' })
  findOne(@Param('id', ParseObjectIdPipe) id: string) {
    return this.discountCodesService.findOne(id);
  }

  @Patch(':id')
  @ApiOperation({ summary: 'Update discount code (admin)' })
  @ApiOkResponse({ description: 'Updated discount code' })
  @ApiNotFoundResponse({ description: 'Discount code not found' })
  @ApiConflictResponse({
    description: 'Another discount code already uses this code',
  })
  update(
    @Param('id', ParseObjectIdPipe) id: string,
    @Body() updateDiscountCodeDto: UpdateDiscountCodeDto,
  ) {
    return this.discountCodesService.update(id, updateDiscountCodeDto);
  }

  @Delete(':id')
  @ApiOperation({ summary: 'Delete discount code (admin)' })
  @ApiNoContentResponse({ description: 'Discount code deleted' })
  @ApiNotFoundResponse({ description: 'Discount code not found' })
  remove(@Param('id', ParseObjectIdPipe) id: string) {
    return this.discountCodesService.remove(id);
  }
}
