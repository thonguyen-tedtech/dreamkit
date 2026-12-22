import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument } from 'mongoose';
import { ContactStatus } from '../../common/enums/contact-status.enum';

export type ContactDocument = HydratedDocument<Contact>;

@Schema({ timestamps: true, suppressReservedKeysWarning: true })
export class Contact {
  @Prop({ required: true })
  name: string;

  @Prop({ required: true })
  email: string;

  @Prop()
  phone?: string;

  @Prop({ required: true })
  message: string;

  @Prop({
    required: true,
    enum: ContactStatus,
    default: ContactStatus.Unread,
    index: true,
  })
  status: ContactStatus;
}

export const ContactSchema = SchemaFactory.createForClass(Contact);
