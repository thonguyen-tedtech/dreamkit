import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument } from 'mongoose';
import { ProductCollar } from '../../common/enums/product-collar.enum';
import { ProductType } from '../../common/enums/product-type.enum';

export type ProductDocument = HydratedDocument<Product>;

@Schema({ timestamps: true, suppressReservedKeysWarning: true })
export class Product {
  @Prop({ required: true })
  name: string;

  @Prop({ required: true })
  price: number;

  @Prop({ required: true })
  category: string;

  @Prop({ type: [String], required: true, default: [] })
  colors: string[];

  @Prop({ required: true })
  primaryColor: string;

  @Prop({ required: true })
  image: string;

  @Prop({ required: true, enum: ProductCollar })
  collar: ProductCollar;

  @Prop({ required: true, enum: ProductType })
  type: ProductType;

  @Prop({ default: false })
  isNew: boolean;

  @Prop({ required: true, default: 0 })
  stock: number;

  @Prop()
  collectionName?: string;

  @Prop({ type: [String], default: [] })
  collectionImages: string[];
}

export const ProductSchema = SchemaFactory.createForClass(Product);
