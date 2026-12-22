import { ApiProperty } from '@nestjs/swagger';
import { PaginationMeta } from '../../common/interfaces/paginated-result.interface';

export class PaginationMetaDto implements PaginationMeta {
  @ApiProperty({ example: 1 })
  page: number;

  @ApiProperty({ example: 20 })
  limit: number;

  @ApiProperty({ example: 16 })
  total: number;

  @ApiProperty({ example: 1 })
  totalPages: number;
}

export class PaginatedProductsResponseDto {
  @ApiProperty({ type: 'array', items: { type: 'object' } })
  data: Record<string, unknown>[];

  @ApiProperty({ type: PaginationMetaDto })
  meta: PaginationMetaDto;
}
