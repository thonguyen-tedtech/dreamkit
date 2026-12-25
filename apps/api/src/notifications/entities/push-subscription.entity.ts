import { Column, Entity, Index, JoinColumn, ManyToOne } from 'typeorm';
import { BaseEntity } from '../../database/base.entity';
import { User } from '../../users/entities/user.entity';

/** A browser (device) that an admin allowed to receive Web Push notifications. */
@Entity('push_subscriptions')
export class PushSubscription extends BaseEntity {
  /** Push service URL; unique per browser profile. */
  @Index({ unique: true })
  @Column({ type: 'text' })
  endpoint: string;

  @Column()
  p256dh: string;

  @Column()
  auth: string;

  @Index()
  @Column({ type: 'bigint' })
  userId: string;

  @ManyToOne(() => User, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'userId' })
  user?: User;

  @Column({ type: 'varchar', nullable: true })
  userAgent?: string | null;
}
