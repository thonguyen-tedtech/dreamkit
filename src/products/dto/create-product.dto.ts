import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  ArrayNotEmpty,
  IsArray,
  IsBoolean,
  IsEnum,
  IsInt,
  IsNotEmpty,
  IsNumber,
  IsOptional,
  IsString,
  Min,
  ValidateNested,
} from 'class-validator';
import { ProductType } from '../../common/enums/product-type.enum';
import { CollectionImageDto } from './collection-image.dto';
import { ProductImageDto } from './product-image.dto';

export class CreateProductDto {
  @ApiProperty({
    example: 'Set quần áo bóng đá Concept Da Nang Storm Green',
  })
  @IsString()
  @IsNotEmpty()
  name: string;

  @ApiProperty({ example: 210000, minimum: 0 })
  @IsNumber()
  @Min(0)
  price: number;

  @ApiProperty({ example: 'Set quần áo bóng đá' })
  @IsString()
  @IsNotEmpty()
  category: string;

  @ApiProperty({ example: ['green', 'black'], type: [String] })
  @IsArray()
  @ArrayNotEmpty()
  @IsString({ each: true })
  colors: string[];

  @ApiProperty({ example: 'green' })
  @IsString()
  @IsNotEmpty()
  primaryColor: string;

  @ApiProperty({ example: '/uploads/2025/11/STORM-GREEN-300x300.jpg' })
  @IsString()
  @IsNotEmpty()
  image: string;

  @ApiProperty({ enum: ProductType, example: ProductType.Set })
  @IsEnum(ProductType)
  type: ProductType;

  @ApiPropertyOptional({ example: true })
  @IsBoolean()
  @IsOptional()
  isNew?: boolean;

  @ApiPropertyOptional({ example: 50, minimum: 0 })
  @IsInt()
  @Min(0)
  @IsOptional()
  stock?: number;

  @ApiPropertyOptional({ type: [ProductImageDto] })
  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => ProductImageDto)
  images?: ProductImageDto[];

  @ApiPropertyOptional({ example: 'Storm Collection' })
  @IsString()
  @IsNotEmpty()
  @IsOptional()
  collectionName?: string;

  @ApiPropertyOptional({ type: [CollectionImageDto] })
  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => CollectionImageDto)
  collectionImages?: CollectionImageDto[];

  @ApiPropertyOptional({ example: 0, minimum: 0 })
  @IsInt()
  @Min(0)
  @IsOptional()
  collectionPosition?: number;

  @ApiPropertyOptional({
    example: 'https://www.youtube.com/watch?v=dQw4w9WgXcQ',
  })
  @IsString()
  @IsNotEmpty()
  @IsOptional()
  videoUrl?: string;

  @ApiPropertyOptional({ example: true })
  @IsBoolean()
  @IsOptional()
  isPreOrder?: boolean;
}
