import { Column, Entity, JoinColumn, OneToOne } from 'typeorm';
import { BaseEntity } from '../../../database/base.entity';
import { User } from '../../../users/entities/user.entity';

/**
 * An admin's authenticator-app (TOTP) settings. Kept out of `users` so the
 * secret can never leak through a user response.
 */
@Entity('user_totp')
export class UserTotp extends BaseEntity {
  /** Unique through the one-to-one relation below. */
  @Column({ type: 'bigint' })
  userId: string;

  @OneToOne(() => User, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'userId' })
  user?: User;

  /** Active base32 secret; null while TOTP is off. */
  @Column({ type: 'varchar', nullable: true })
  secret: string | null;

  /** Secret shown during setup, promoted to `secret` once a code verifies. */
  @Column({ type: 'varchar', nullable: true })
  pendingSecret: string | null;

  @Column({ type: 'timestamptz', nullable: true })
  enabledAt: Date | null;

  /** Last accepted time step, so a code can't be replayed. */
  @Column({ type: 'integer', nullable: true })
  lastUsedStep: number | null;

  @Column({ type: 'integer', default: 0 })
  failedAttempts: number;

  @Column({ type: 'timestamptz', nullable: true })
  lockedUntil: Date | null;

  /** SHA-256 of the emailed reset token (the token itself is never stored). */
  @Column({ type: 'varchar', nullable: true })
  resetTokenHash: string | null;

  @Column({ type: 'timestamptz', nullable: true })
  resetRequestedAt: Date | null;
}
