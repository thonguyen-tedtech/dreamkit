import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  ArrayMinSize,
  IsArray,
  IsUUID,
  IsOptional,
  ValidateNested,
} from 'class-validator';
import { CustomizationDetailDto } from './customization-detail.dto';

export class CreateOrderItemDto {
  @ApiPropertyOptional({
    example: '3f6c2a4e-8b1d-4c7a-9e2f-1a5b6c7d8e9f',
    description:
      'Required when productDesignMode is Standard. Must be omitted when productDesignMode is Custom.',
  })
  @IsOptional()
  @IsUUID()
  productId?: string;

  @ApiProperty({ type: [CustomizationDetailDto] })
  @IsArray()
  @ArrayMinSize(1)
  @ValidateNested({ each: true })
  @Type(() => CustomizationDetailDto)
  customizationDetails: CustomizationDetailDto[];
}
