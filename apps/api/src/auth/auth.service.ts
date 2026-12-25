import {
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import * as bcrypt from 'bcrypt';
import { randomUUID } from 'crypto';
import { UserRole } from '../common/enums/user-role.enum';
import { isSnowflakeId } from '../common/snowflake';
import { MailService } from '../mail/mail.service';
import { User } from '../users/entities/user.entity';
import { UsersService } from '../users/users.service';
import { RegisterDto } from './dto/register.dto';
import { TotpService } from './totp/totp.service';
import { resolveJwtSecret } from './jwt-secret';

export interface JwtPayload {
  sub: string;
  email: string;
  role: UserRole;
}

interface MfaPayload {
  sub: string;
  typ: 'mfa';
}

/** How long the password step stays valid while the code is entered. */
const MFA_TOKEN_TTL = '5m';

export interface SessionResult {
  mfaRequired: false;
  accessToken: string;
  user: ReturnType<UsersService['sanitizeUser']>;
}

export interface MfaChallengeResult {
  mfaRequired: true;
  mfaToken: string;
}

export type LoginResult = SessionResult | MfaChallengeResult;

@Injectable()
export class AuthService {
  constructor(
    private readonly usersService: UsersService,
    private readonly jwtService: JwtService,
    private readonly mailService: MailService,
    private readonly configService: ConfigService,
    private readonly totpService: TotpService,
  ) {}

  async register(registerDto: RegisterDto) {
    // No app offers sign-up today; keep the endpoint shut unless enabled.
    if (
      this.configService.get<string>('ALLOW_SELF_REGISTRATION', 'false') !==
      'true'
    ) {
      throw new NotFoundException('Registration is disabled');
    }

    const existing = await this.usersService.findByEmail(registerDto.email);
    if (existing) {
      throw new ConflictException('Email already in use');
    }

    const verificationToken = randomUUID();
    const expiresHours = this.configService.get<number>(
      'EMAIL_VERIFICATION_EXPIRES_HOURS',
      24,
    );
    const emailVerificationExpires = new Date(
      Date.now() + expiresHours * 60 * 60 * 1000,
    );

    const user = await this.usersService.createRegisteredUser({
      ...registerDto,
      role: UserRole.User,
      isEmailVerified: false,
      emailVerificationToken: verificationToken,
      emailVerificationExpires,
    });

    await this.mailService.sendVerificationEmail(
      user.email,
      user.name,
      verificationToken,
    );

    return {
      message:
        'Registration successful. Please verify your email before login.',
      email: user.email,
    };
  }

  async verifyEmail(token: string) {
    const user = await this.usersService.findByVerificationToken(token);

    if (!user) {
      throw new UnauthorizedException('Invalid verification token');
    }

    if (
      user.emailVerificationExpires &&
      user.emailVerificationExpires < new Date()
    ) {
      throw new UnauthorizedException('Verification token has expired');
    }

    await this.usersService.markEmailVerified(user.id);

    await this.mailService.sendWelcomeEmail(user.email, user.name);

    return {
      message: 'Email verified successfully. You can now login.',
      email: user.email,
    };
  }

  async validateUser(email: string, password: string): Promise<User> {
    const user = await this.usersService.findByEmailWithPassword(email);

    if (!user) {
      throw new UnauthorizedException('Invalid credentials');
    }

    const isPasswordValid = await bcrypt.compare(password, user.password);
    if (!isPasswordValid) {
      throw new UnauthorizedException('Invalid credentials');
    }

    return user;
  }

  /**
   * Password step. Accounts with an authenticator app get a short-lived
   * `mfaToken` instead of a session, to exchange via `completeTotpLogin`.
   */
  async login(user: User): Promise<LoginResult> {
    if (!user.isEmailVerified) {
      throw new ForbiddenException('Email not verified');
    }

    if (await this.totpService.isEnabled(user.id)) {
      const payload: MfaPayload = { sub: user.id, typ: 'mfa' };
      return {
        mfaRequired: true,
        mfaToken: this.jwtService.sign(payload, {
          secret: this.mfaSecret(),
          expiresIn: MFA_TOKEN_TTL,
        }),
      };
    }

    return this.issueSession(user);
  }

  /** Code step: checks the authenticator code and issues the session. */
  async completeTotpLogin(
    mfaToken: string,
    code: string,
  ): Promise<SessionResult> {
    const user = await this.userFromMfaToken(mfaToken);
    await this.totpService.verifyCode(user.id, code);
    return this.issueSession(user);
  }

  /** Lost authenticator: emails a reset link (password already verified). */
  async requestTotpReset(mfaToken: string) {
    const user = await this.userFromMfaToken(mfaToken);
    return this.totpService.requestReset(user);
  }

  private issueSession(user: User): SessionResult {
    const payload: JwtPayload = {
      sub: user.id,
      email: user.email,
      role: user.role,
    };

    return {
      mfaRequired: false,
      accessToken: this.jwtService.sign(payload),
      user: this.usersService.sanitizeUser(user),
    };
  }

  private async userFromMfaToken(mfaToken: string): Promise<User> {
    let payload: MfaPayload;
    try {
      payload = await this.jwtService.verifyAsync<MfaPayload>(mfaToken, {
        secret: this.mfaSecret(),
      });
    } catch {
      throw new UnauthorizedException(
        'Your sign-in expired. Enter your password again.',
      );
    }
    if (payload.typ !== 'mfa' || !isSnowflakeId(payload.sub)) {
      throw new UnauthorizedException('Invalid sign-in token');
    }
    return this.usersService.findEntityById(payload.sub);
  }

  /**
   * A key distinct from the session key, so an mfaToken can never pass the
   * JWT guard as a session.
   */
  private mfaSecret(): string {
    return `${resolveJwtSecret(this.configService)}:mfa`;
  }
}
