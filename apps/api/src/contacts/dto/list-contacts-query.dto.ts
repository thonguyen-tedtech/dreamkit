import { ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsInt, IsOptional, Max, Min } from 'class-validator';

export const DEFAULT_CONTACT_PAGE = 1;
export const DEFAULT_CONTACT_LIMIT = 20;
export const MAX_CONTACT_LIMIT = 100;

export class ListContactsQueryDto {
  @ApiPropertyOptional({
    minimum: 1,
    default: DEFAULT_CONTACT_PAGE,
    example: 1,
    description: 'Page number (1-based)',
  })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  page?: number = DEFAULT_CONTACT_PAGE;

  @ApiPropertyOptional({
    minimum: 1,
    maximum: MAX_CONTACT_LIMIT,
    default: DEFAULT_CONTACT_LIMIT,
    example: 20,
    description: 'Items per page',
  })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(MAX_CONTACT_LIMIT)
  limit?: number = DEFAULT_CONTACT_LIMIT;
}
