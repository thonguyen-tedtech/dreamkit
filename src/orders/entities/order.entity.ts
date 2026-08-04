import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { randomUUID } from 'node:crypto';
import { HydratedDocument, Types } from 'mongoose';
import { OrderItemFulfillmentStatus } from '../../common/enums/order-item-fulfillment-status.enum';
import { OrderStatus } from '../../common/enums/order-status.enum';
import { PaymentMethod } from '../../common/enums/payment-method.enum';

@Schema({ _id: true })
export class OrderItem {
  @Prop({ type: Types.ObjectId, ref: 'Product', required: true })
  product: Types.ObjectId;

  @Prop({ required: true })
  quantity: number;

  @Prop({ required: true })
  unitPrice: number;

  @Prop({ required: true })
  color: string;

  @Prop({ required: true })
  size: string;

  @Prop({ default: false })
  isPreOrder: boolean;

  @Prop()
  preOrderAvailableDate?: Date;

  @Prop({
    enum: OrderItemFulfillmentStatus,
    default: OrderItemFulfillmentStatus.Fulfilled,
  })
  fulfillmentStatus: OrderItemFulfillmentStatus;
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

  @Prop({ required: true, unique: true, default: () => randomUUID() })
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
}

export const OrderSchema = SchemaFactory.createForClass(Order);
