import { NotFoundException } from '@nestjs/common';
import { UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtModule, JwtService } from '@nestjs/jwt';
import { Test } from '@nestjs/testing';
import { UserRole } from '../common/enums/user-role.enum';
import { MailService } from '../mail/mail.service';
import { User } from '../users/entities/user.entity';
import { UsersService } from '../users/users.service';
import { AuthService } from './auth.service';
import { TotpService } from './totp/totp.service';

const admin = {
  id: '1000000000000000001',
  email: 'admin@dreamkit.vn',
  role: UserRole.Admin,
  isEmailVerified: true,
} as User;

describe('AuthService two-step login', () => {
  let service: AuthService;
  let jwt: JwtService;
  const totp = {
    isEnabled: jest.fn<Promise<boolean>, [string]>(),
    verifyCode: jest.fn<Promise<void>, [string, string]>(),
    requestReset: jest.fn(),
  };

  beforeEach(async () => {
    jest.clearAllMocks();
    const moduleRef = await Test.createTestingModule({
      imports: [JwtModule.register({ secret: 'test-secret' })],
      providers: [
        AuthService,
        { provide: TotpService, useValue: totp },
        { provide: MailService, useValue: {} },
        {
          provide: ConfigService,
          useValue: {
            get: (key: string, fallback?: unknown) =>
              key === 'JWT_SECRET' ? 'test-secret' : fallback,
          },
        },
        {
          provide: UsersService,
          useValue: {
            sanitizeUser: (user: User) => ({ ...user }),
            findEntityById: jest.fn().mockResolvedValue(admin),
          },
        },
      ],
    }).compile();
    service = moduleRef.get(AuthService);
    jwt = moduleRef.get(JwtService);
  });

  it('keeps self-registration shut unless ALLOW_SELF_REGISTRATION=true', async () => {
    await expect(
      service.register({
        email: 'new@example.com',
        password: 'password123',
      } as never),
    ).rejects.toThrow(NotFoundException);
  });

  it('issues a session straight away without TOTP', async () => {
    totp.isEnabled.mockResolvedValue(false);

    const result = await service.login(admin);

    expect(result.mfaRequired).toBe(false);
    expect(result).toHaveProperty('accessToken');
  });

  it('asks for a code when TOTP is on, with a token that is not a session', async () => {
    totp.isEnabled.mockResolvedValue(true);

    const result = await service.login(admin);

    expect(result).toEqual({
      mfaRequired: true,
      mfaToken: expect.any(String) as string,
    });
    const { mfaToken } = result as { mfaToken: string };
    // Signed with a different key, so the session guard rejects it.
    expect(() => {
      jwt.verify<{ sub: string }>(mfaToken);
    }).toThrow();
  });

  it('exchanges mfaToken + valid code for a session', async () => {
    totp.isEnabled.mockResolvedValue(true);
    const { mfaToken } = (await service.login(admin)) as { mfaToken: string };

    const session = await service.completeTotpLogin(mfaToken, '123456');

    expect(totp.verifyCode).toHaveBeenCalledWith(
      '1000000000000000001',
      '123456',
    );
    expect(jwt.verify<{ sub: string }>(session.accessToken).sub).toBe(
      '1000000000000000001',
    );
  });

  it('rejects a session token used as mfaToken', async () => {
    totp.isEnabled.mockResolvedValue(false);
    const { accessToken } = (await service.login(admin)) as {
      accessToken: string;
    };

    await expect(
      service.completeTotpLogin(accessToken, '123456'),
    ).rejects.toThrow(UnauthorizedException);
    expect(totp.verifyCode).not.toHaveBeenCalled();
  });
});
