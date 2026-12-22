import { Column, Entity, Index } from 'typeorm';
import { ContactStatus } from '../../common/enums/contact-status.enum';
import { BaseEntity } from '../../database/base.entity';

@Entity('contacts')
export class Contact extends BaseEntity {
  @Column()
  name: string;

  @Column()
  email: string;

  @Column({ type: 'varchar', nullable: true })
  phone?: string | null;

  @Column({ type: 'text' })
  message: string;

  @Index()
  @Column({ type: 'varchar', default: ContactStatus.Unread })
  status: ContactStatus;
}
