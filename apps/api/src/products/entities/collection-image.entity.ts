import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument, Types } from 'mongoose';

export type CollectionImageDocument = HydratedDocument<CollectionImage>;

@Schema({ timestamps: true })
export class CollectionImage {
  @Prop({ type: Types.ObjectId, ref: 'Product', required: true, index: true })
  product: Types.ObjectId;

  @Prop({ required: true })
  url: string;

  @Prop({ required: true })
  color: string;

  @Prop({ required: true, default: 0 })
  position: number;
}

export const CollectionImageSchema =
  SchemaFactory.createForClass(CollectionImage);
