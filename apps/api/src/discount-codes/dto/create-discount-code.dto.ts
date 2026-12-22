import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsEnum,
  IsInt,
  IsNotEmpty,
  IsNumber,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
} from 'class-validator';
import { DiscountCodeStatus } from '../../common/enums/discount-code-status.enum';

export class CreateDiscountCodeDto {
  @ApiProperty({ example: 'SUMMER10', maxLength: 50 })
  @IsString()
  @IsNotEmpty()
  @MaxLength(50)
  code: string;

  @ApiProperty({ example: 10, minimum: 1, maximum: 100 })
  @IsInt()
  @Min(1)
  @Max(100)
  percent: number;

  @ApiProperty({ example: 'Summer 2026 promo', maxLength: 500 })
  @IsString()
  @IsNotEmpty()
  @MaxLength(500)
  description: string;

  @ApiProperty({ example: 200_000, minimum: 0 })
  @IsNumber()
  @Min(0)
  minOrderTotal: number;

  @ApiPropertyOptional({
    enum: DiscountCodeStatus,
    example: DiscountCodeStatus.Active,
    description: 'Defaults to active when omitted.',
  })
  @IsOptional()
  @IsEnum(DiscountCodeStatus)
  status?: DiscountCodeStatus;
}
