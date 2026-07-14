import { ApiProperty } from '@nestjs/swagger';
import { IsInt, IsMongoId, IsString, Min, MaxLength } from 'class-validator';

export class CreateOrderItemDto {
  @ApiProperty({ example: '507f1f77bcf86cd799439011' })
  @IsMongoId()
  productId: string;

  @ApiProperty({ example: 2, minimum: 1 })
  @IsInt()
  @Min(1)
  quantity: number;

  @ApiProperty({ example: 'black', maxLength: 50 })
  @IsString()
  @MaxLength(50)
  color: string;

  @ApiProperty({ example: 'M', maxLength: 20 })
  @IsString()
  @MaxLength(20)
  size: string;
}
