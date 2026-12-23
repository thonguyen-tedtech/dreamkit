import {
  BadRequestException,
  HttpException,
  HttpStatus,
  Injectable,
  Logger,
  ServiceUnavailableException,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectRepository } from '@nestjs/typeorm';
import { createHash, randomBytes } from 'crypto';
import { MoreThan, Repository } from 'typeorm';
import { MailService } from '../../mail/mail.service';
import { User } from '../../users/entities/user.entity';
import { UserTotp } from './entities/user-totp.entity';
import {
  decryptSecret,
  encryptSecret,
  isEncrypted,
  parseEncryptionKey,
} from './totp-crypto';
import { buildOtpauthUrl, generateTotpSecret, verifyTotp } from './totp.util';

export const TOTP_ISSUER = 'Dreamkit Admin';
export const MAX_FAILED_ATTEMPTS = 5;
export const LOCK_MINUTES = 15;
export const RESET_LINK_MINUTES = 30;
/** Minimum gap between two reset emails for the same account. */
export const RESET_RESEND_SECONDS = 60;

export interface TotpSetup {
  secret: string;
  otpauthUrl: string;
}

const sha256 = (value: string) =>
  createHash('sha256').update(value).digest('hex');

/**
 * Authenticator-app (TOTP) second factor for admins: setup, login check with
 * replay protection and lockout, and an emailed reset link for a lost device.
 */
@Injectable()
export class TotpService {
  private readonly logger = new Logger(TotpService.name);
  /** AES-256 key for secrets at rest; null disables setting up TOTP. */
  private readonly encryptionKey: Buffer | null;

  constructor(
    @InjectRepository(UserTotp)
    private readonly totpRepository: Repository<UserTotp>,
    private readonly mailService: MailService,
    private readonly configService: ConfigService,
  ) {
    this.encryptionKey = parseEncryptionKey(
      this.configService.get<string>('TOTP_ENCRYPTION_KEY'),
    );
    if (!this.encryptionKey) {
      this.logger.error(
        'TOTP_ENCRYPTION_KEY is missing or not 32 bytes of base64 ' +
          '(openssl rand -base64 32); two-factor setup and sign-in are unavailable.',
      );
    }
  }

  async isEnabled(userId: string): Promise<boolean> {
    const record = await this.totpRepository.findOneBy({ userId });
    return Boolean(record?.secret);
  }

  async status(userId: string) {
    const record = await this.totpRepository.findOneBy({ userId });
    return {
      enabled: Boolean(record?.secret),
      enabledAt: record?.secret ? record.enabledAt : null,
      recoveryConfigured: Boolean(this.recoveryEmail()),
      /** False when TOTP_ENCRYPTION_KEY is missing: setup is impossible. */
      available: this.encryptionKey !== null,
    };
  }

  /** Starts (or restarts) setup with a fresh secret; TOTP stays off until confirmed. */
  async startSetup(user: User): Promise<TotpSetup> {
    const record = await this.findOrCreate(user.id);
    if (record.secret) {
      throw new BadRequestException('Two-factor authentication is already on');
    }
    const secret = generateTotpSecret();
    record.pendingSecret = this.seal(secret, user.id);
    await this.totpRepository.save(record);
    return {
      secret,
      otpauthUrl: buildOtpauthUrl(secret, user.email, TOTP_ISSUER),
    };
  }

  async confirmSetup(user: User, code: string): Promise<void> {
    const record = await this.totpRepository.findOneBy({ userId: user.id });
    if (!record?.pendingSecret) {
      throw new BadRequestException('Start the setup first');
    }
    const step = verifyTotp(this.open(record.pendingSecret, user.id), code);
    if (step === null) {
      throw new BadRequestException('Invalid code');
    }
    record.secret = record.pendingSecret;
    record.pendingSecret = null;
    record.enabledAt = new Date();
    record.lastUsedStep = step;
    record.failedAttempts = 0;
    record.lockedUntil = null;
    record.resetTokenHash = null;
    await this.totpRepository.save(record);
    this.logger.log(`Two-factor authentication enabled for ${user.email}`);
  }

  async disable(user: User, code: string): Promise<void> {
    await this.verifyCode(user.id, code);
    await this.clear(user.id);
    this.logger.log(`Two-factor authentication disabled for ${user.email}`);
  }

  /**
   * Checks a login (or sensitive-action) code. Each code works once, and too
   * many wrong codes lock the account's second factor for a while.
   */
  async verifyCode(userId: string, code: string): Promise<void> {
    const record = await this.totpRepository.findOneBy({ userId });
    if (!record?.secret) {
      throw new BadRequestException('Two-factor authentication is off');
    }

    const now = Date.now();
    if (record.lockedUntil && record.lockedUntil.getTime() > now) {
      throw new HttpException(
        'Too many wrong codes. Try again later.',
        HttpStatus.TOO_MANY_REQUESTS,
      );
    }

    const secret = this.open(record.secret, userId);
    const step = verifyTotp(secret, code, now);
    if (step === null || step <= (record.lastUsedStep ?? -1)) {
      record.failedAttempts += 1;
      if (record.failedAttempts >= MAX_FAILED_ATTEMPTS) {
        record.failedAttempts = 0;
        record.lockedUntil = new Date(now + LOCK_MINUTES * 60_000);
      }
      await this.totpRepository.save(record);
      throw new UnauthorizedException('Invalid code');
    }

    record.lastUsedStep = step;
    record.failedAttempts = 0;
    record.lockedUntil = null;
    if (!isEncrypted(record.secret)) {
      // Secret saved before encryption existed: store it encrypted now.
      record.secret = this.seal(secret, userId);
    }
    await this.totpRepository.save(record);
  }

  /**
   * Emails a one-time link that turns TOTP off, to the recovery address set
   * in `TOTP_RECOVERY_EMAIL`. Only reachable after the password was checked.
   */
  async requestReset(user: User): Promise<{ sentTo: string }> {
    const recoveryEmail = this.recoveryEmail();
    if (!recoveryEmail) {
      throw new ServiceUnavailableException(
        'TOTP_RECOVERY_EMAIL is not configured on the server',
      );
    }

    const record = await this.totpRepository.findOneBy({ userId: user.id });
    if (!record?.secret) {
      throw new BadRequestException('Two-factor authentication is off');
    }

    const now = Date.now();
    if (
      record.resetRequestedAt &&
      now - record.resetRequestedAt.getTime() < RESET_RESEND_SECONDS * 1000
    ) {
      throw new HttpException(
        'A reset link was just sent. Please wait a minute.',
        HttpStatus.TOO_MANY_REQUESTS,
      );
    }

    const token = randomBytes(32).toString('base64url');
    record.resetTokenHash = sha256(token);
    record.resetRequestedAt = new Date(now);
    await this.totpRepository.save(record);

    const link = `${this.adminUrl()}/reset-otp/?token=${token}`;
    const sent = await this.mailService.sendTotpResetEmail(
      recoveryEmail,
      user.email,
      link,
      RESET_LINK_MINUTES,
    );
    if (!sent) {
      throw new ServiceUnavailableException('Could not send the reset email');
    }
    this.logger.log(`TOTP reset link for ${user.email} sent`);
    return { sentTo: maskEmail(recoveryEmail) };
  }

  /** Turns TOTP off for the account the (unexpired, unused) token belongs to. */
  async resetWithToken(token: string): Promise<{ email: string }> {
    const record = await this.totpRepository.findOne({
      where: {
        resetTokenHash: sha256(token),
        resetRequestedAt: MoreThan(
          new Date(Date.now() - RESET_LINK_MINUTES * 60_000),
        ),
      },
      relations: { user: true },
    });
    if (!record) {
      throw new BadRequestException(
        'This reset link is invalid or has expired',
      );
    }
    await this.clear(record.userId);
    const email = record.user?.email ?? '';
    this.logger.warn(
      `Two-factor authentication reset by email link for ${email}`,
    );
    return { email };
  }

  /** Encrypts a secret for storage. */
  private seal(secret: string, userId: string): string {
    return encryptSecret(secret, this.requireKey(), userId);
  }

  /** Decrypts a stored secret (plaintext from before encryption passes through). */
  private open(stored: string, userId: string): string {
    if (!isEncrypted(stored)) {
      return stored;
    }
    try {
      return decryptSecret(stored, this.requireKey(), userId);
    } catch (error) {
      if (error instanceof ServiceUnavailableException) throw error;
      this.logger.error(
        `Cannot decrypt the TOTP secret of user ${userId}: wrong TOTP_ENCRYPTION_KEY?`,
      );
      throw new ServiceUnavailableException(
        'Two-factor authentication is unavailable on the server',
      );
    }
  }

  private requireKey(): Buffer {
    if (!this.encryptionKey) {
      throw new ServiceUnavailableException(
        'Two-factor authentication is unavailable: TOTP_ENCRYPTION_KEY is not configured',
      );
    }
    return this.encryptionKey;
  }

  private async clear(userId: string): Promise<void> {
    await this.totpRepository.update(
      { userId },
      {
        secret: null,
        pendingSecret: null,
        enabledAt: null,
        lastUsedStep: null,
        failedAttempts: 0,
        lockedUntil: null,
        resetTokenHash: null,
        resetRequestedAt: null,
      },
    );
  }

  private async findOrCreate(userId: string): Promise<UserTotp> {
    return (
      (await this.totpRepository.findOneBy({ userId })) ??
      this.totpRepository.create({ userId, failedAttempts: 0 })
    );
  }

  private recoveryEmail(): string | undefined {
    return (
      this.configService.get<string>('TOTP_RECOVERY_EMAIL')?.trim() || undefined
    );
  }

  private adminUrl(): string {
    return (
      this.configService.get<string>('ADMIN_URL') ?? 'http://localhost:13001'
    ).replace(/\/+$/, '');
  }
}

/** "an***@dreamkit.vn" — enough to recognise, not to harvest. */
export function maskEmail(email: string): string {
  const [local, domain] = email.split('@');
  if (!domain) return email;
  return `${local.slice(0, 2)}***@${domain}`;
}
