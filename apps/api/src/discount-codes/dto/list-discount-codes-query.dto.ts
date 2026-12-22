import { ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsInt, IsOptional, Max, Min } from 'class-validator';

export const DEFAULT_DISCOUNT_CODE_PAGE = 1;
export const DEFAULT_DISCOUNT_CODE_LIMIT = 20;
export const MAX_DISCOUNT_CODE_LIMIT = 100;

export class ListDiscountCodesQueryDto {
  @ApiPropertyOptional({
    minimum: 1,
    default: DEFAULT_DISCOUNT_CODE_PAGE,
    example: 1,
    description: 'Page number (1-based)',
  })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  page?: number = DEFAULT_DISCOUNT_CODE_PAGE;

  @ApiPropertyOptional({
    minimum: 1,
    maximum: MAX_DISCOUNT_CODE_LIMIT,
    default: DEFAULT_DISCOUNT_CODE_LIMIT,
    example: 20,
    description: 'Items per page',
  })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(MAX_DISCOUNT_CODE_LIMIT)
  limit?: number = DEFAULT_DISCOUNT_CODE_LIMIT;
}
