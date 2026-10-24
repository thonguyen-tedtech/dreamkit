import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  ArrayMinSize,
  IsArray,
  IsMongoId,
  IsOptional,
  ValidateNested,
} from 'class-validator';
import { CustomizationDetailDto } from './customization-detail.dto';

export class CreateOrderItemDto {
  @ApiPropertyOptional({
    example: '507f1f77bcf86cd799439011',
    description:
      'Required when productDesignMode is Standard. Must be omitted when productDesignMode is Custom.',
  })
  @IsOptional()
  @IsMongoId()
  productId?: string;

  @ApiProperty({ type: [CustomizationDetailDto] })
  @IsArray()
  @ArrayMinSize(1)
  @ValidateNested({ each: true })
  @Type(() => CustomizationDetailDto)
  customizationDetails: CustomizationDetailDto[];
}
