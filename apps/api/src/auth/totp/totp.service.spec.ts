import {
  BadRequestException,
  HttpException,
  ServiceUnavailableException,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Test } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { createHash, randomBytes } from 'crypto';
import { MailService } from '../../mail/mail.service';
import { User } from '../../users/entities/user.entity';
import { UserTotp } from './entities/user-totp.entity';
import { MAX_FAILED_ATTEMPTS, maskEmail, TotpService } from './totp.service';
import { isEncrypted } from './totp-crypto';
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

  let plainSecret = '';
  const currentCode = () => totpCode(plainSecret, timeStep());
  const KEY = randomBytes(32).toString('base64');

  async function build() {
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
    return moduleRef.get(TotpService);
  }

  async function enable() {
    plainSecret = (await service.startSetup(user)).secret;
    await service.confirmSetup(user, currentCode());
    // Pretend the setup code was used a step ago so the current one is fresh.
    (record as UserTotp).lastUsedStep = timeStep() - 2;
  }

  beforeEach(async () => {
    record = null;
    config = {
      TOTP_RECOVERY_EMAIL: 'owner@dreamkit.vn',
      ADMIN_URL: 'https://admin.dreamkit.vn/',
      TOTP_ENCRYPTION_KEY: KEY,
    };
    jest.clearAllMocks();
    sendTotpResetEmail.mockResolvedValue(true);
    service = await build();
  });

  describe('encryption at rest', () => {
    it('stores pending and active secrets encrypted', async () => {
      plainSecret = (await service.startSetup(user)).secret;
      expect(isEncrypted(record?.pendingSecret ?? '')).toBe(true);
      expect(record?.pendingSecret).not.toContain(plainSecret);

      await service.confirmSetup(user, currentCode());
      expect(isEncrypted(record?.secret ?? '')).toBe(true);
      expect(record?.secret).not.toContain(plainSecret);
    });

    it('re-encrypts a secret saved before encryption on the next sign-in', async () => {
      plainSecret = 'JBSWY3DPEHPK3PXPJBSWY3DPEHPK3PXP';
      record = {
        userId: user.id,
        secret: plainSecret,
        lastUsedStep: timeStep() - 2,
        failedAttempts: 0,
      } as UserTotp;

      await service.verifyCode(user.id, currentCode());

      expect(isEncrypted(record.secret ?? '')).toBe(true);
    });

    it('refuses setup without TOTP_ENCRYPTION_KEY', async () => {
      config.TOTP_ENCRYPTION_KEY = undefined;
      service = await build();
      await expect(service.startSetup(user)).rejects.toThrow(
        ServiceUnavailableException,
      );
    });

    it('answers 503 rather than accepting codes with the wrong key', async () => {
      await enable();
      config.TOTP_ENCRYPTION_KEY = randomBytes(32).toString('base64');
      service = await build();
      await expect(service.verifyCode(user.id, currentCode())).rejects.toThrow(
        ServiceUnavailableException,
      );
    });
  });

  it('only enables after a valid code from the new secret', async () => {
    const setup = await service.startSetup(user);
    expect(setup.otpauthUrl).toContain(`secret=${setup.secret}`);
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
