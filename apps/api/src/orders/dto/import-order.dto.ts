import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayMinSize,
  IsArray,
  IsBoolean,
  IsDateString,
  IsEmail,
  IsEnum,
  IsNotEmpty,
  IsNumber,
  IsOptional,
  IsString,
  IsUrl,
  MaxLength,
  Min,
  ValidateNested,
} from 'class-validator';
import { IsSnowflakeId } from '../../common/snowflake';
import { OrderItemFulfillmentStatus } from '../../common/enums/order-item-fulfillment-status.enum';
import { OrderStatus } from '../../common/enums/order-status.enum';
import { OrderType } from '../../common/enums/order-type.enum';
import { PaymentMethod } from '../../common/enums/payment-method.enum';
import { ProductDesignMode } from '../../common/enums/product-design-mode.enum';
import { CustomizationDetailDto } from './customization-detail.dto';

/** One line of an order carried over from the old system, as it was sold. */
export class ImportOrderItemDto {
  @ApiPropertyOptional({
    description: 'Product in this catalogue; omit when it no longer exists.',
  })
  @IsOptional()
  @IsSnowflakeId()
  productId?: string;

  @ApiPropertyOptional({ maxLength: 200 })
  @IsOptional()
  @IsString()
  @MaxLength(200)
  productName?: string;

  @ApiPropertyOptional({ example: 'white', maxLength: 20 })
  @IsOptional()
  @IsString()
  @MaxLength(20)
  color?: string;

  @ApiProperty({ minimum: 0 })
  @IsNumber()
  @Min(0)
  unitPrice: number;

  @ApiPropertyOptional({ default: false })
  @IsOptional()
  @IsBoolean()
  isPreOrder?: boolean;

  @ApiPropertyOptional({ enum: OrderItemFulfillmentStatus })
  @IsOptional()
  @IsEnum(OrderItemFulfillmentStatus)
  fulfillmentStatus?: OrderItemFulfillmentStatus;

  @ApiProperty({ type: [CustomizationDetailDto] })
  @IsArray()
  @ArrayMinSize(1)
  @ValidateNested({ each: true })
  @Type(() => CustomizationDetailDto)
  customizationDetails: CustomizationDetailDto[];
}

/**
 * An order from the old system. Unlike a new order it keeps its own code,
 * status, totals and dates, and it does not touch stock or notify anyone.
 */
export class ImportOrderDto {
  @ApiProperty({ example: 'DK-21309-88592', maxLength: 64 })
  @IsString()
  @IsNotEmpty()
  @MaxLength(64)
  hash: string;

  @ApiProperty({ enum: OrderStatus })
  @IsEnum(OrderStatus)
  status: OrderStatus;

  @ApiProperty({ enum: OrderType })
  @IsEnum(OrderType)
  orderType: OrderType;

  @ApiProperty({ enum: ProductDesignMode })
  @IsEnum(ProductDesignMode)
  productDesignMode: ProductDesignMode;

  @ApiPropertyOptional({ type: [String] })
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(20)
  @IsUrl({ protocols: ['https'], require_protocol: true }, { each: true })
  customDesignImages?: string[];

  @ApiProperty({ minimum: 0 })
  @IsNumber()
  @Min(0)
  totalAmount: number;

  @ApiPropertyOptional({ minimum: 0 })
  @IsOptional()
  @IsNumber()
  @Min(0)
  discount?: number;

  @ApiProperty({ enum: PaymentMethod })
  @IsEnum(PaymentMethod)
  paymentMethod: PaymentMethod;

  @ApiProperty()
  @IsBoolean()
  isPaid: boolean;

  @ApiPropertyOptional({ maxLength: 200 })
  @IsOptional()
  @IsString()
  @MaxLength(200)
  name?: string;

  @ApiPropertyOptional({ maxLength: 30 })
  @IsOptional()
  @IsString()
  @MaxLength(30)
  phone?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsEmail()
  email?: string;

  @ApiPropertyOptional({ maxLength: 2000 })
  @IsOptional()
  @IsString()
  @MaxLength(2000)
  note?: string;

  @ApiProperty({ maxLength: 500 })
  @IsString()
  @MaxLength(500)
  address: string;

  @ApiPropertyOptional({ maxLength: 100 })
  @IsOptional()
  @IsString()
  @MaxLength(100)
  trackingNumber?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsDateString()
  confirmedAt?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsDateString()
  productionCompletedAt?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsDateString()
  printingCompletedAt?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsDateString()
  shippingCompletedAt?: string;

  @ApiProperty()
  @IsDateString()
  createdAt: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsDateString()
  updatedAt?: string;

  @ApiProperty({ type: [ImportOrderItemDto] })
  @IsArray()
  @ArrayMinSize(1)
  @ValidateNested({ each: true })
  @Type(() => ImportOrderItemDto)
  items: ImportOrderItemDto[];
}

export class ImportOrdersDto {
  @ApiProperty({ type: [ImportOrderDto] })
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(500)
  @ValidateNested({ each: true })
  @Type(() => ImportOrderDto)
  orders: ImportOrderDto[];
}
