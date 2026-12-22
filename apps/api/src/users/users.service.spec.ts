import {
  ConflictException,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import * as bcrypt from 'bcrypt';
import { UserRole } from '../common/enums/user-role.enum';
import { User } from './entities/user.entity';
import { UsersService } from './users.service';

const USER_ID = '3f6c2a4e-8b1d-4c7a-9e2f-1a5b6c7d8e9f';

describe('UsersService', () => {
  let service: UsersService;

  const baseUser = {
    id: USER_ID,
    email: 'jane@example.com',
    name: 'Jane',
    role: UserRole.User,
    address: '1 Test St',
    phone: '555-0100',
    isEmailVerified: true,
  };

  const queryBuilder = {
    addSelect: jest.fn().mockReturnThis(),
    where: jest.fn().mockReturnThis(),
    getOne: jest.fn(),
  };

  const mockUserRepository = {
    create: jest.fn((dto: Record<string, unknown>) => ({ ...dto })),
    save: jest.fn<Promise<unknown>, [Record<string, unknown>]>(),
    find: jest.fn(),
    findOneBy: jest.fn(),
    countBy: jest.fn(),
    delete: jest.fn(),
    update: jest.fn(),
    createQueryBuilder: jest.fn(() => queryBuilder),
  };

  beforeEach(async () => {
    jest.clearAllMocks();
    mockUserRepository.findOneBy.mockReset();
    mockUserRepository.save.mockImplementation(
      (entity: Record<string, unknown>) =>
        Promise.resolve({ id: USER_ID, ...entity }),
    );

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        UsersService,
        { provide: getRepositoryToken(User), useValue: mockUserRepository },
        {
          provide: ConfigService,
          useValue: {
            get: jest.fn((_key: string, fallback: unknown) => fallback),
          },
        },
      ],
    }).compile();

    service = module.get(UsersService);
  });

  describe('create', () => {
    it('hashes the password, marks the email verified and never returns secrets', async () => {
      mockUserRepository.findOneBy.mockResolvedValue(null);

      const result = await service.create({
        email: baseUser.email,
        name: baseUser.name,
        password: 'secret123',
        address: baseUser.address,
        phone: baseUser.phone,
        role: UserRole.User,
      });

      const saved = mockUserRepository.save.mock.calls[0][0] as {
        password: string;
        isEmailVerified: boolean;
      };
      expect(saved.isEmailVerified).toBe(true);
      await expect(bcrypt.compare('secret123', saved.password)).resolves.toBe(
        true,
      );
      expect(result).not.toHaveProperty('password');
    });

    it('throws ConflictException when the email is taken', async () => {
      mockUserRepository.findOneBy.mockResolvedValue(baseUser);

      await expect(
        service.create({
          email: baseUser.email,
          name: 'x',
          password: 'secret123',
          address: 'x',
          phone: 'x',
          role: UserRole.User,
        }),
      ).rejects.toThrow(ConflictException);
    });
  });

  describe('findAll', () => {
    it('returns sanitized users newest first', async () => {
      mockUserRepository.find.mockResolvedValue([
        { ...baseUser, emailVerificationExpires: new Date() },
      ]);

      const result = await service.findAll();

      expect(mockUserRepository.find).toHaveBeenCalledWith({
        order: { createdAt: 'DESC' },
      });
      expect(result).toEqual([baseUser]);
    });
  });

  describe('findOne', () => {
    it('throws NotFoundException for an unknown id', async () => {
      mockUserRepository.findOneBy.mockResolvedValue(null);

      await expect(service.findOne(USER_ID)).rejects.toThrow(NotFoundException);
    });
  });

  describe('update', () => {
    it('rejects an email already used by someone else', async () => {
      mockUserRepository.findOneBy
        .mockResolvedValueOnce({ ...baseUser })
        .mockResolvedValueOnce({ id: 'other' });

      await expect(
        service.update(USER_ID, { email: 'taken@example.com' }),
      ).rejects.toThrow(ConflictException);
    });

    it('re-hashes a new password', async () => {
      mockUserRepository.findOneBy.mockResolvedValue({ ...baseUser });

      await service.update(USER_ID, { password: 'newsecret' });

      const saved = mockUserRepository.save.mock.calls[0][0] as {
        password: string;
      };
      await expect(bcrypt.compare('newsecret', saved.password)).resolves.toBe(
        true,
      );
    });

    it('refuses to demote the last admin', async () => {
      const admin = { ...baseUser, role: UserRole.Admin };
      mockUserRepository.findOneBy.mockResolvedValue(admin);
      mockUserRepository.countBy.mockResolvedValue(1);

      await expect(
        service.update(USER_ID, { role: UserRole.User }),
      ).rejects.toThrow(ForbiddenException);
      expect(mockUserRepository.save).not.toHaveBeenCalled();
    });

    it('allows demoting an admin when another admin exists', async () => {
      mockUserRepository.findOneBy.mockResolvedValue({
        ...baseUser,
        role: UserRole.Admin,
      });
      mockUserRepository.countBy.mockResolvedValue(2);

      const result = await service.update(USER_ID, { role: UserRole.User });

      expect(result.role).toBe(UserRole.User);
    });
  });

  describe('remove', () => {
    it('deletes a regular user', async () => {
      mockUserRepository.findOneBy.mockResolvedValue({ ...baseUser });

      await service.remove(USER_ID);

      expect(mockUserRepository.delete).toHaveBeenCalledWith({ id: USER_ID });
    });

    it('refuses to delete the last admin', async () => {
      mockUserRepository.findOneBy.mockResolvedValue({
        ...baseUser,
        role: UserRole.Admin,
      });
      mockUserRepository.countBy.mockResolvedValue(1);

      await expect(service.remove(USER_ID)).rejects.toThrow(ForbiddenException);
      expect(mockUserRepository.delete).not.toHaveBeenCalled();
    });

    it('throws NotFoundException for an unknown id', async () => {
      mockUserRepository.findOneBy.mockResolvedValue(null);

      await expect(service.remove(USER_ID)).rejects.toThrow(NotFoundException);
    });
  });

  describe('lookups with hidden columns', () => {
    it('selects the password when looking up by email for login', async () => {
      queryBuilder.getOne.mockResolvedValue(baseUser);

      await service.findByEmailWithPassword(baseUser.email);

      expect(queryBuilder.addSelect).toHaveBeenCalledWith('user.password');
      expect(queryBuilder.where).toHaveBeenCalledWith('user.email = :email', {
        email: baseUser.email,
      });
    });

    it('selects the token when looking up by verification token', async () => {
      queryBuilder.getOne.mockResolvedValue(null);

      await expect(service.findByVerificationToken('tok')).resolves.toBeNull();
      expect(queryBuilder.addSelect).toHaveBeenCalledWith([
        'user.password',
        'user.emailVerificationToken',
      ]);
    });

    it('finds by plain email', async () => {
      mockUserRepository.findOneBy.mockResolvedValue(baseUser);

      await expect(service.findByEmail(baseUser.email)).resolves.toEqual(
        baseUser,
      );
    });
  });

  describe('markEmailVerified', () => {
    it('sets the flag and clears the token fields', async () => {
      await service.markEmailVerified(USER_ID);

      expect(mockUserRepository.update).toHaveBeenCalledWith(
        { id: USER_ID },
        {
          isEmailVerified: true,
          emailVerificationToken: null,
          emailVerificationExpires: null,
        },
      );
    });
  });

  describe('createRegisteredUser', () => {
    it('hashes the password before saving', async () => {
      await service.createRegisteredUser({
        ...baseUser,
        password: 'secret123',
        isEmailVerified: false,
      });

      const saved = mockUserRepository.save.mock.calls[0][0] as {
        password: string;
      };
      expect(saved.password).not.toBe('secret123');
    });
  });
});
