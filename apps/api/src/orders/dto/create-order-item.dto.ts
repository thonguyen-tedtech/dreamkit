import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  ArrayMinSize,
  IsArray,
  IsOptional,
  IsString,
  MaxLength,
  ValidateNested,
} from 'class-validator';
import { IsSnowflakeId } from '../../common/snowflake';
import { CustomizationDetailDto } from './customization-detail.dto';

export class CreateOrderItemDto {
  @ApiPropertyOptional({
    example: '1234567890123456789',
    description:
      'Required when productDesignMode is Standard. Must be omitted when productDesignMode is Custom.',
  })
  @IsOptional()
  @IsSnowflakeId()
  productId?: string;

  @ApiPropertyOptional({
    example: 'blue',
    description: "Colour picked, one of the product's colours.",
  })
  @IsOptional()
  @IsString()
  @MaxLength(20)
  color?: string;

  @ApiProperty({ type: [CustomizationDetailDto] })
  @IsArray()
  @ArrayMinSize(1)
  @ValidateNested({ each: true })
  @Type(() => CustomizationDetailDto)
  customizationDetails: CustomizationDetailDto[];
}
