import {
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectModel } from '@nestjs/mongoose';
import * as bcrypt from 'bcrypt';
import { Model } from 'mongoose';
import { UserRole } from '../common/enums/user-role.enum';
import { CreateUserDto } from './dto/create-user.dto';
import { UpdateUserDto } from './dto/update-user.dto';
import { User, UserDocument } from './entities/user.entity';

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
    @InjectModel(User.name)
    private readonly userModel: Model<UserDocument>,
    private readonly configService: ConfigService,
  ) {}

  async create(createUserDto: CreateUserDto): Promise<Omit<User, 'password'>> {
    const existing = await this.userModel
      .findOne({ email: createUserDto.email })
      .exec();

    if (existing) {
      throw new ConflictException('Email already in use');
    }

    const user = new this.userModel({
      ...createUserDto,
      password: await this.hashPassword(createUserDto.password),
      isEmailVerified: true,
    });
    const saved = await user.save();
    return this.sanitizeUser(saved);
  }

  async createRegisteredUser(
    input: CreateRegisteredUserInput,
  ): Promise<UserDocument> {
    const user = new this.userModel({
      ...input,
      password: await this.hashPassword(input.password),
    });
    return user.save();
  }

  async findAll(): Promise<Omit<User, 'password'>[]> {
    const users = await this.userModel.find().sort({ createdAt: -1 }).exec();
    return users.map((user) => this.sanitizeUser(user));
  }

  async findOne(id: string): Promise<Omit<User, 'password'>> {
    const user = await this.userModel.findById(id).exec();

    if (!user) {
      throw new NotFoundException(`User with id "${id}" not found`);
    }

    return this.sanitizeUser(user);
  }

  async getProfile(userId: string): Promise<Omit<User, 'password'>> {
    return this.findOne(userId);
  }

  async update(
    id: string,
    updateUserDto: UpdateUserDto,
  ): Promise<Omit<User, 'password'>> {
    const user = await this.userModel.findById(id).exec();

    if (!user) {
      throw new NotFoundException(`User with id "${id}" not found`);
    }

    if (updateUserDto.email && updateUserDto.email !== user.email) {
      const existing = await this.userModel
        .findOne({ email: updateUserDto.email })
        .exec();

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
    const saved = await user.save();
    return this.sanitizeUser(saved);
  }

  async remove(id: string): Promise<void> {
    const user = await this.userModel.findById(id).exec();

    if (!user) {
      throw new NotFoundException(`User with id "${id}" not found`);
    }

    if (user.role === UserRole.Admin) {
      await this.assertLastAdmin(user.id);
    }

    await this.userModel.findByIdAndDelete(id).exec();
  }

  async findEntityById(id: string): Promise<UserDocument> {
    const user = await this.userModel.findById(id).exec();

    if (!user) {
      throw new NotFoundException(`User with id "${id}" not found`);
    }

    return user;
  }

  async findByEmail(email: string): Promise<UserDocument | null> {
    return this.userModel.findOne({ email }).exec();
  }

  async findByEmailWithPassword(email: string): Promise<UserDocument | null> {
    return this.userModel.findOne({ email }).select('+password').exec();
  }

  async findByVerificationToken(token: string): Promise<UserDocument | null> {
    return this.userModel
      .findOne({ emailVerificationToken: token })
      .select('+emailVerificationToken +password')
      .exec();
  }

  sanitizeUser(user: UserDocument): Omit<User, 'password'> {
    const obj = user.toObject();
    const {
      password,
      emailVerificationToken,
      emailVerificationExpires,
      ...rest
    } = obj;
    void password;
    void emailVerificationToken;
    void emailVerificationExpires;
    return rest;
  }

  private async assertLastAdmin(userId: string): Promise<void> {
    const adminCount = await this.userModel
      .countDocuments({ role: UserRole.Admin })
      .exec();

    if (adminCount <= 1) {
      const user = await this.userModel.findById(userId).exec();
      if (user?.role === UserRole.Admin) {
        throw new ForbiddenException('Cannot remove or demote the last admin');
      }
    }
  }

  private async hashPassword(password: string): Promise<string> {
    const saltRounds = this.configService.get<number>('BCRYPT_SALT_ROUNDS', 10);
    return bcrypt.hash(password, saltRounds);
  }
}
