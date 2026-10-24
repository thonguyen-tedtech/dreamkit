import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  ArrayMinSize,
  IsArray,
  IsEmail,
  IsEnum,
  IsNotEmpty,
  IsNumber,
  IsOptional,
  IsString,
  MaxLength,
  Min,
  ValidateIf,
  ValidateNested,
} from 'class-validator';
import { OrderType } from '../../common/enums/order-type.enum';
import { PaymentMethod } from '../../common/enums/payment-method.enum';
import { ProductDesignMode } from '../../common/enums/product-design-mode.enum';
import { CreateOrderItemDto } from './create-order-item.dto';

export class CreateOrderDto {
  @ApiProperty({ type: [CreateOrderItemDto] })
  @IsArray()
  @ArrayMinSize(1)
  @ValidateNested({ each: true })
  @Type(() => CreateOrderItemDto)
  items: CreateOrderItemDto[];

  @ApiProperty({ enum: PaymentMethod, example: PaymentMethod.Cash })
  @IsEnum(PaymentMethod)
  paymentMethod: PaymentMethod;

  @ApiProperty({
    example: '123 Main St, Springfield',
    maxLength: 500,
    description: 'Delivery address. Required for every order.',
  })
  @IsString()
  @IsNotEmpty()
  @MaxLength(500)
  address: string;

  @ApiPropertyOptional({
    example: 20000,
    minimum: 0,
    description:
      'Flat amount subtracted from the line-item sum. Rejected if it exceeds that sum.',
  })
  @IsOptional()
  @IsNumber()
  @Min(0)
  discount?: number;

  @ApiPropertyOptional({
    example: 'SUMMER10',
    maxLength: 50,
    description:
      'Must be an active discount code whose minimum order total the order meets.',
  })
  @IsOptional()
  @IsString()
  @MaxLength(50)
  discountCode?: string;

  @ApiPropertyOptional({
    example: 'Jane Doe',
    maxLength: 100,
    description: 'Required when no authenticated session is present.',
  })
  @IsOptional()
  @IsString()
  @MaxLength(100)
  name?: string;

  @ApiPropertyOptional({
    example: '+1-555-0100',
    maxLength: 30,
    description: 'Required when no authenticated session is present.',
  })
  @IsOptional()
  @IsString()
  @MaxLength(30)
  phone?: string;

  @ApiPropertyOptional({ example: 'jane.doe@example.com' })
  @IsOptional()
  @IsEmail()
  email?: string;

  @ApiPropertyOptional({
    example: 'Leave at front desk',
    maxLength: 2000,
  })
  @IsOptional()
  @IsString()
  @MaxLength(2000)
  note?: string;

  @ApiPropertyOptional({
    enum: OrderType,
    default: OrderType.Single,
    description: 'Single: order for one person. Team: bulk order for a group.',
  })
  @IsOptional()
  @IsEnum(OrderType)
  orderType?: OrderType;

  @ApiPropertyOptional({
    enum: ProductDesignMode,
    default: ProductDesignMode.Standard,
    description:
      'Standard orders reference existing catalog products. Custom orders require customDesignImages and are automatically set to "In Production".',
  })
  @IsOptional()
  @IsEnum(ProductDesignMode)
  productDesignMode?: ProductDesignMode;

  @ApiPropertyOptional({
    example: 1500000,
    minimum: 0,
    description:
      'Order price before discounts. Required when productDesignMode is Custom; must be omitted when it is Standard (the price is then computed from catalog products).',
  })
  @ValidateIf(
    (dto: CreateOrderDto) => dto.productDesignMode === ProductDesignMode.Custom,
  )
  @IsNumber()
  @Min(0)
  customPrice?: number;

  @ApiPropertyOptional({
    type: [String],
    example: [
      'https://cdn.example.com/uploads/custom-design-1.webp',
      'https://cdn.example.com/uploads/custom-design-2.webp',
    ],
    description:
      'Links to the admin-uploaded custom design images, from POST /uploads/image. At least one is required when productDesignMode is Custom.',
  })
  @ValidateIf(
    (dto: CreateOrderDto) => dto.productDesignMode === ProductDesignMode.Custom,
  )
  @IsArray()
  @ArrayMinSize(1)
  @IsString({ each: true })
  @IsNotEmpty({ each: true })
  customDesignImages?: string[];
}
