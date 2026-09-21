import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument, Types } from 'mongoose';
import { OrderItemFulfillmentStatus } from '../../common/enums/order-item-fulfillment-status.enum';
import { OrderStatus } from '../../common/enums/order-status.enum';
import { OrderType } from '../../common/enums/order-type.enum';
import { PaymentMethod } from '../../common/enums/payment-method.enum';
import { ProductDesignMode } from '../../common/enums/product-design-mode.enum';

@Schema({ _id: false })
export class CustomizationDetail {
  @Prop({ required: true })
  size: string;

  @Prop()
  name?: string;

  @Prop()
  jerseyNumber?: string;

  @Prop({ required: true })
  quantity: number;
}

export const CustomizationDetailSchema =
  SchemaFactory.createForClass(CustomizationDetail);

@Schema({ _id: true })
export class OrderItem {
  @Prop({ type: Types.ObjectId, ref: 'Product', required: false })
  product?: Types.ObjectId;

  @Prop()
  productName?: string;

  @Prop({ required: true })
  unitPrice: number;

  @Prop({ default: false })
  isPreOrder: boolean;

  @Prop({
    enum: OrderItemFulfillmentStatus,
    default: OrderItemFulfillmentStatus.Fulfilled,
  })
  fulfillmentStatus: OrderItemFulfillmentStatus;

  @Prop({ type: [CustomizationDetailSchema], default: [] })
  customizationDetails: CustomizationDetail[];
}

export const OrderItemSchema = SchemaFactory.createForClass(OrderItem);

export type OrderDocument = HydratedDocument<Order>;

@Schema({ timestamps: true })
export class Order {
  @Prop({ type: Types.ObjectId, ref: 'User', required: false })
  user?: Types.ObjectId;

  @Prop({ type: [OrderItemSchema], default: [] })
  items: OrderItem[];

  @Prop({ enum: OrderStatus, default: OrderStatus.PENDING })
  status: OrderStatus;

  @Prop({ enum: OrderType, default: OrderType.Single })
  orderType: OrderType;

  @Prop({ enum: ProductDesignMode, default: ProductDesignMode.Standard })
  productDesignMode: ProductDesignMode;

  @Prop({ type: [String], default: [] })
  customDesignImages: string[];

  @Prop({ required: true, default: 0 })
  totalAmount: number;

  @Prop({ default: 0 })
  discount: number;

  @Prop()
  discountCode?: string;

  @Prop()
  discountPercent?: number;

  @Prop({ enum: PaymentMethod, required: true })
  paymentMethod: PaymentMethod;

  @Prop({ default: false })
  isPaid: boolean;

  @Prop({ required: true, unique: true })
  hash: string;

  @Prop()
  name?: string;

  @Prop()
  phone?: string;

  @Prop()
  email?: string;

  @Prop()
  note?: string;

  @Prop({ required: true })
  address: string;

  @Prop()
  trackingNumber?: string;

  @Prop()
  confirmedAt?: Date;

  @Prop()
  productionCompletedAt?: Date;

  @Prop()
  printingCompletedAt?: Date;

  @Prop()
  shippingCompletedAt?: Date;
}

export const OrderSchema = SchemaFactory.createForClass(Order);
