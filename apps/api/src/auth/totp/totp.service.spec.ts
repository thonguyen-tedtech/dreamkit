import {
  BadRequestException,
  HttpException,
  ServiceUnavailableException,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Test } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { createHash } from 'crypto';
import { MailService } from '../../mail/mail.service';
import { User } from '../../users/entities/user.entity';
import { UserTotp } from './entities/user-totp.entity';
import { MAX_FAILED_ATTEMPTS, maskEmail, TotpService } from './totp.service';
import { timeStep, totpCode } from './totp.util';

const user = { id: 'u1', email: 'admin@dreamkit.vn' } as User;

describe('TotpService', () => {
  let service: TotpService;
  let record: UserTotp | null;
  let config: Record<string, string | undefined>;
  const sendTotpResetEmail = jest.fn<
    Promise<boolean>,
    [string, string, string, number]
  >();

  const repository = {
    findOneBy: jest.fn(() => Promise.resolve(record)),
    findOne: jest.fn(),
    create: jest.fn((input: Partial<UserTotp>) => ({ ...input }) as UserTotp),
    save: jest.fn((input: UserTotp) => {
      record = input;
      return Promise.resolve(input);
    }),
    update: jest.fn((_where: unknown, patch: Partial<UserTotp>) => {
      record = { ...(record as UserTotp), ...patch };
      return Promise.resolve();
    }),
  };

  const currentCode = () =>
    totpCode(record?.secret ?? record?.pendingSecret ?? '', timeStep());

  async function enable() {
    await service.startSetup(user);
    await service.confirmSetup(user, currentCode());
    // Pretend the setup code was used a step ago so the current one is fresh.
    (record as UserTotp).lastUsedStep = timeStep() - 2;
  }

  beforeEach(async () => {
    record = null;
    config = {
      TOTP_RECOVERY_EMAIL: 'owner@dreamkit.vn',
      ADMIN_URL: 'https://admin.dreamkit.vn/',
    };
    jest.clearAllMocks();
    sendTotpResetEmail.mockResolvedValue(true);

    const moduleRef = await Test.createTestingModule({
      providers: [
        TotpService,
        { provide: getRepositoryToken(UserTotp), useValue: repository },
        { provide: MailService, useValue: { sendTotpResetEmail } },
        {
          provide: ConfigService,
          useValue: { get: (key: string) => config[key] },
        },
      ],
    }).compile();
    service = moduleRef.get(TotpService);
  });

  it('only enables after a valid code from the new secret', async () => {
    const setup = await service.startSetup(user);
    expect(setup.otpauthUrl).toContain('otpauth://totp/');
    expect(await service.isEnabled(user.id)).toBe(false);

    await expect(service.confirmSetup(user, '000000')).rejects.toThrow(
      BadRequestException,
    );
    await service.confirmSetup(user, totpCode(setup.secret, timeStep()));

    expect(await service.isEnabled(user.id)).toBe(true);
    expect(record?.pendingSecret).toBeNull();
  });

  it('accepts a code once and rejects its replay', async () => {
    await enable();
    const code = currentCode();

    await service.verifyCode(user.id, code);
    await expect(service.verifyCode(user.id, code)).rejects.toThrow(
      UnauthorizedException,
    );
  });

  it('locks after too many wrong codes, even for a right one', async () => {
    await enable();
    for (let i = 0; i < MAX_FAILED_ATTEMPTS; i += 1) {
      await expect(service.verifyCode(user.id, '000000')).rejects.toThrow(
        UnauthorizedException,
      );
    }

    await expect(service.verifyCode(user.id, currentCode())).rejects.toThrow(
      HttpException,
    );
    expect(record?.lockedUntil).toBeInstanceOf(Date);
  });

  it('needs a valid code to disable', async () => {
    await enable();
    await expect(service.disable(user, '000000')).rejects.toThrow();
    await service.disable(user, currentCode());
    expect(record?.secret).toBeNull();
  });

  describe('reset by email', () => {
    it('emails a one-time link to the recovery address and stores only its hash', async () => {
      await enable();

      const result = await service.requestReset(user);

      expect(result.sentTo).toBe('ow***@dreamkit.vn');
      const [to, account, link] = sendTotpResetEmail.mock.calls[0];
      expect(to).toBe('owner@dreamkit.vn');
      expect(account).toBe(user.email);
      const token = new URL(link).searchParams.get('token') ?? '';
      expect(
        link.startsWith('https://admin.dreamkit.vn/reset-otp/?token='),
      ).toBe(true);
      expect(record?.resetTokenHash).toBe(
        createHash('sha256').update(token).digest('hex'),
      );
      expect(record?.resetTokenHash).not.toContain(token);
    });

    it('refuses a second request within a minute', async () => {
      await enable();
      await service.requestReset(user);
      await expect(service.requestReset(user)).rejects.toThrow(HttpException);
    });

    it('needs TOTP_RECOVERY_EMAIL', async () => {
      config.TOTP_RECOVERY_EMAIL = '';
      await enable();
      await expect(service.requestReset(user)).rejects.toThrow(
        ServiceUnavailableException,
      );
    });

    it('reports a failed email', async () => {
      await enable();
      sendTotpResetEmail.mockResolvedValue(false);
      await expect(service.requestReset(user)).rejects.toThrow(
        ServiceUnavailableException,
      );
    });

    it('turns TOTP off with a valid token', async () => {
      await enable();
      repository.findOne.mockResolvedValue({ ...record, user });

      expect(await service.resetWithToken('x'.repeat(43))).toEqual({
        email: user.email,
      });
      expect(record?.secret).toBeNull();
      expect(record?.resetTokenHash).toBeNull();
    });

    it('rejects an unknown or expired token', async () => {
      repository.findOne.mockResolvedValue(null);
      await expect(service.resetWithToken('x'.repeat(43))).rejects.toThrow(
        BadRequestException,
      );
    });
  });

  it('masks emails', () => {
    expect(maskEmail('an.nguyen@dreamkit.vn')).toBe('an***@dreamkit.vn');
  });
});
