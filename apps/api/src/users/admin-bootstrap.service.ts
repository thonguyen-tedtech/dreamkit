import { Injectable, Logger, OnApplicationBootstrap } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { UserRole } from '../common/enums/user-role.enum';
import { User } from './entities/user.entity';
import { UsersService } from './users.service';

const MIN_PASSWORD_LENGTH = 12;

/**
 * First-deploy convenience: when the database has no admin yet and
 * ADMIN_EMAIL / ADMIN_PASSWORD are set, creates that admin on boot. It never
 * touches an existing account, so changing the variables later does nothing;
 * remove them once you have signed in.
 */
@Injectable()
export class AdminBootstrapService implements OnApplicationBootstrap {
  private readonly logger = new Logger(AdminBootstrapService.name);

  constructor(
    @InjectRepository(User)
    private readonly userRepository: Repository<User>,
    private readonly usersService: UsersService,
    private readonly configService: ConfigService,
  ) {}

  async onApplicationBootstrap(): Promise<void> {
    const email = this.configService.get<string>('ADMIN_EMAIL')?.trim();
    const password = this.configService.get<string>('ADMIN_PASSWORD') ?? '';
    if (!email || !password) return;

    if (await this.userRepository.existsBy({ role: UserRole.Admin })) return;

    if (password.length < MIN_PASSWORD_LENGTH) {
      this.logger.error(
        `ADMIN_PASSWORD must be at least ${MIN_PASSWORD_LENGTH} characters; no admin created.`,
      );
      return;
    }

    if (await this.userRepository.existsBy({ email })) {
      this.logger.error(
        `${email} already exists as a non-admin account; no admin created.`,
      );
      return;
    }

    await this.usersService.create({
      email,
      password,
      name: 'Admin',
      address: 'System',
      phone: '000-000-0000',
      role: UserRole.Admin,
    });
    this.logger.log(`Created the first admin account: ${email}`);
  }
}
