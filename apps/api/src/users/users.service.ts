import {
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectRepository } from '@nestjs/typeorm';
import * as bcrypt from 'bcrypt';
import { Repository } from 'typeorm';
import { UserRole } from '../common/enums/user-role.enum';
import { isSnowflakeId } from '../common/snowflake';
import { CreateUserDto } from './dto/create-user.dto';
import { UpdateUserDto } from './dto/update-user.dto';
import { User } from './entities/user.entity';

export type SafeUser = Omit<
  User,
  'password' | 'emailVerificationToken' | 'emailVerificationExpires'
>;

interface CreateRegisteredUserInput {
  email: string;
  name: string;
  password: string;
  address: string;
  phone: string;
  role: UserRole;
  isEmailVerified: boolean;
  emailVerificationToken?: string;
  emailVerificationExpires?: Date;
}

@Injectable()
export class UsersService {
  constructor(
    @InjectRepository(User)
    private readonly userRepository: Repository<User>,
    private readonly configService: ConfigService,
  ) {}

  async create(createUserDto: CreateUserDto): Promise<SafeUser> {
    const existing = await this.userRepository.findOneBy({
      email: createUserDto.email,
    });

    if (existing) {
      throw new ConflictException('Email already in use');
    }

    const user = this.userRepository.create({
      ...createUserDto,
      password: await this.hashPassword(createUserDto.password),
      isEmailVerified: true,
    });
    const saved = await this.userRepository.save(user);
    return this.sanitizeUser(saved);
  }

  async createRegisteredUser(input: CreateRegisteredUserInput): Promise<User> {
    const user = this.userRepository.create({
      ...input,
      password: await this.hashPassword(input.password),
    });
    return this.userRepository.save(user);
  }

  async findAll(): Promise<SafeUser[]> {
    const users = await this.userRepository.find({
      order: { createdAt: 'DESC' },
    });
    return users.map((user) => this.sanitizeUser(user));
  }

  async findOne(id: string): Promise<SafeUser> {
    return this.sanitizeUser(await this.findEntityById(id));
  }

  async getProfile(userId: string): Promise<SafeUser> {
    return this.findOne(userId);
  }

  async update(id: string, updateUserDto: UpdateUserDto): Promise<SafeUser> {
    const user = await this.findEntityById(id);

    if (updateUserDto.email && updateUserDto.email !== user.email) {
      const existing = await this.userRepository.findOneBy({
        email: updateUserDto.email,
      });

      if (existing) {
        throw new ConflictException('Email already in use');
      }
    }

    if (
      updateUserDto.role &&
      user.role === UserRole.Admin &&
      updateUserDto.role === UserRole.User
    ) {
      await this.assertLastAdmin(user.id);
    }

    Object.assign(user, {
      ...updateUserDto,
      ...(updateUserDto.password && {
        password: await this.hashPassword(updateUserDto.password),
      }),
    });
    const saved = await this.userRepository.save(user);
    return this.sanitizeUser(saved);
  }

  async remove(id: string): Promise<void> {
    const user = await this.findEntityById(id);

    if (user.role === UserRole.Admin) {
      await this.assertLastAdmin(user.id);
    }

    await this.userRepository.delete({ id });
  }

  async findEntityById(id: string): Promise<User> {
    const user = isSnowflakeId(id)
      ? await this.userRepository.findOneBy({ id })
      : null;

    if (!user) {
      throw new NotFoundException(`User with id "${id}" not found`);
    }

    return user;
  }

  async findByEmail(email: string): Promise<User | null> {
    return this.userRepository.findOneBy({ email });
  }

  async findByEmailWithPassword(email: string): Promise<User | null> {
    return this.userRepository
      .createQueryBuilder('user')
      .addSelect('user.password')
      .where('user.email = :email', { email })
      .getOne();
  }

  async findByVerificationToken(token: string): Promise<User | null> {
    return this.userRepository
      .createQueryBuilder('user')
      .addSelect(['user.password', 'user.emailVerificationToken'])
      .where('user.emailVerificationToken = :token', { token })
      .getOne();
  }

  async markEmailVerified(userId: string): Promise<void> {
    await this.userRepository.update(
      { id: userId },
      {
        isEmailVerified: true,
        emailVerificationToken: null,
        emailVerificationExpires: null,
      },
    );
  }

  sanitizeUser(user: User): SafeUser {
    const {
      password,
      emailVerificationToken,
      emailVerificationExpires,
      ...rest
    } = user;
    void password;
    void emailVerificationToken;
    void emailVerificationExpires;
    return rest;
  }

  private async assertLastAdmin(userId: string): Promise<void> {
    const adminCount = await this.userRepository.countBy({
      role: UserRole.Admin,
    });

    if (adminCount <= 1) {
      const user = await this.userRepository.findOneBy({ id: userId });
      if (user?.role === UserRole.Admin) {
        throw new ForbiddenException('Cannot remove or demote the last admin');
      }
    }
  }

  private async hashPassword(password: string): Promise<string> {
    const saltRounds = Number(
      this.configService.get<number>('BCRYPT_SALT_ROUNDS', 10),
    );
    return bcrypt.hash(password, saltRounds);
  }
}
