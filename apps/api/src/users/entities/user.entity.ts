import { Column, Entity } from 'typeorm';
import { UserRole } from '../../common/enums/user-role.enum';
import { BaseEntity } from '../../database/base.entity';

@Entity('users')
export class User extends BaseEntity {
  @Column({ unique: true })
  email: string;

  @Column()
  name: string;

  @Column({ select: false })
  password: string;

  @Column({ type: 'varchar', default: UserRole.User })
  role: UserRole;

  @Column()
  address: string;

  @Column()
  phone: string;

  @Column({ default: false })
  isEmailVerified: boolean;

  @Column({ type: 'varchar', nullable: true, select: false })
  emailVerificationToken?: string | null;

  @Column({ type: 'timestamptz', nullable: true })
  emailVerificationExpires?: Date | null;
}
