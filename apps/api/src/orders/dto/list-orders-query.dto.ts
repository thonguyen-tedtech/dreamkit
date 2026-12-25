import { ApiPropertyOptional } from '@nestjs/swagger';
import { Transform, Type } from 'class-transformer';
import {
  IsBoolean,
  IsDateString,
  IsEnum,
  IsInt,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
} from 'class-validator';
import { OrderStatus } from '../../common/enums/order-status.enum';
import { OrderType } from '../../common/enums/order-type.enum';
import { PaymentMethod } from '../../common/enums/payment-method.enum';

export const DEFAULT_ORDER_PAGE = 1;
export const DEFAULT_ORDER_LIMIT = 20;
export const MAX_ORDER_LIMIT = 100;

export class ListOrdersQueryDto {
  @ApiPropertyOptional({ minimum: 1, default: DEFAULT_ORDER_PAGE })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  page?: number = DEFAULT_ORDER_PAGE;

  @ApiPropertyOptional({
    minimum: 1,
    maximum: MAX_ORDER_LIMIT,
    default: DEFAULT_ORDER_LIMIT,
  })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(MAX_ORDER_LIMIT)
  limit?: number = DEFAULT_ORDER_LIMIT;

  @ApiPropertyOptional({
    description:
      'Order code, customer name or email (accents ignored), or 3+ digits of the phone',
    maxLength: 100,
  })
  @IsOptional()
  @IsString()
  @MaxLength(100)
  q?: string;

  @ApiPropertyOptional({ enum: OrderStatus })
  @IsOptional()
  @IsEnum(OrderStatus)
  status?: OrderStatus;

  @ApiPropertyOptional({ type: Boolean })
  @IsOptional()
  @Transform(({ value }: { value: unknown }) =>
    value === 'true' ? true : value === 'false' ? false : value,
  )
  @IsBoolean()
  isPaid?: boolean;

  @ApiPropertyOptional({ enum: PaymentMethod })
  @IsOptional()
  @IsEnum(PaymentMethod)
  paymentMethod?: PaymentMethod;

  @ApiPropertyOptional({ enum: OrderType })
  @IsOptional()
  @IsEnum(OrderType)
  orderType?: OrderType;

  @ApiPropertyOptional({ description: 'Created at or after (ISO date-time)' })
  @IsOptional()
  @IsDateString()
  from?: string;

  @ApiPropertyOptional({ description: 'Created at or before (ISO date-time)' })
  @IsOptional()
  @IsDateString()
  to?: string;
}
