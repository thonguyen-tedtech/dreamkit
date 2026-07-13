import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument } from 'mongoose';
import { DiscountCodeStatus } from '../../common/enums/discount-code-status.enum';

export type DiscountCodeDocument = HydratedDocument<DiscountCode>;

@Schema({ timestamps: true })
export class DiscountCode {
  @Prop({ required: true, unique: true })
  code: string;

  @Prop({ required: true })
  percent: number;

  @Prop({ required: true })
  description: string;

  @Prop({ required: true, default: 0 })
  minOrderTotal: number;

  @Prop({
    required: true,
    enum: DiscountCodeStatus,
    default: DiscountCodeStatus.Active,
  })
  status: DiscountCodeStatus;
}

export const DiscountCodeSchema = SchemaFactory.createForClass(DiscountCode);
