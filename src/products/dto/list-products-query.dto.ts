import { ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsInt, IsOptional, Max, Min } from 'class-validator';

export const DEFAULT_PRODUCT_PAGE = 1;
export const DEFAULT_PRODUCT_LIMIT = 20;
export const MAX_PRODUCT_LIMIT = 100;

export class ListProductsQueryDto {
  @ApiPropertyOptional({
    minimum: 1,
    default: DEFAULT_PRODUCT_PAGE,
    example: 1,
    description: 'Page number (1-based)',
  })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  page?: number = DEFAULT_PRODUCT_PAGE;

  @ApiPropertyOptional({
    minimum: 1,
    maximum: MAX_PRODUCT_LIMIT,
    default: DEFAULT_PRODUCT_LIMIT,
    example: 20,
    description: 'Items per page',
  })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(MAX_PRODUCT_LIMIT)
  limit?: number = DEFAULT_PRODUCT_LIMIT;
}
