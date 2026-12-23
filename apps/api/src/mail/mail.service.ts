import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import * as nodemailer from 'nodemailer';

const RESEND_API_URL = 'https://api.resend.com/emails';
const SEND_TIMEOUT_MS = 10_000;

/**
 * Outgoing email. Uses Resend when `RESEND_API_KEY` is set, otherwise SMTP
 * (in local Docker that is the Mailpit catcher). `MAIL_FROM` must be on a
 * domain verified in Resend.
 */
@Injectable()
export class MailService {
  private readonly logger = new Logger(MailService.name);
  private readonly resendApiKey: string | undefined;

  constructor(private readonly configService: ConfigService) {
    this.resendApiKey =
      this.configService.get<string>('RESEND_API_KEY')?.trim() || undefined;
    this.logger.log(
      this.resendApiKey
        ? 'Sending email with Resend'
        : `Sending email over SMTP (${this.configService.get<string>('SMTP_HOST', 'smtp.gmail.com')})`,
    );
  }

  private get provider(): 'Resend' | 'SMTP' {
    return this.resendApiKey ? 'Resend' : 'SMTP';
  }

  async sendVerificationEmail(
    to: string,
    name: string,
    token: string,
  ): Promise<void> {
    const verificationUrl = this.buildVerificationUrl(token);
    await this.sendMail(
      to,
      'Verify your email',
      `Hello ${name},\n\nPlease verify your email by using this token: ${token}\n\nOr visit: ${verificationUrl}`,
    );
  }

  async sendWelcomeEmail(to: string, name: string): Promise<void> {
    await this.sendMail(
      to,
      'Welcome to Dreamkit',
      `Hello ${name},\n\nYour email has been verified. Welcome aboard!`,
    );
  }

  /**
   * Sends the "turn off two-factor" link to the recovery mailbox. Returns
   * false when the email could not be sent.
   */
  async sendTotpResetEmail(
    to: string,
    accountEmail: string,
    link: string,
    expiresMinutes: number,
  ): Promise<boolean> {
    return this.sendMail(
      to,
      'Dreamkit Admin: đặt lại xác thực hai bước',
      [
        `Có yêu cầu tắt xác thực hai bước (ứng dụng xác thực) cho tài khoản quản trị ${accountEmail}.`,
        '',
        `Mở liên kết sau để tắt, rồi đăng nhập bằng mật khẩu và bật lại với ứng dụng mới (hết hạn sau ${expiresMinutes} phút, chỉ dùng được một lần):`,
        link,
        '',
        'Nếu không phải bạn yêu cầu, hãy bỏ qua email này và đổi mật khẩu tài khoản ngay: người gửi yêu cầu đã biết mật khẩu.',
      ].join('\n'),
    );
  }

  private buildVerificationUrl(token: string): string {
    const port = this.configService.get<number>('PORT', 18000);
    return `http://localhost:${port}/api/auth/verify-email (POST with body: { "token": "${token}" })`;
  }

  private async sendMail(
    to: string,
    subject: string,
    text: string,
  ): Promise<boolean> {
    try {
      if (this.resendApiKey) {
        await this.sendWithResend(to, subject, text);
      } else {
        await this.sendWithSmtp(to, subject, text);
      }
      return true;
    } catch (error) {
      this.logger.error(
        `Failed to send email to ${to} via ${this.provider}: ${
          error instanceof Error ? error.message : String(error)
        }`,
      );
      return false;
    }
  }

  /** Resend HTTP API (https://resend.com/docs/api-reference/emails/send-email). */
  private async sendWithResend(
    to: string,
    subject: string,
    text: string,
  ): Promise<void> {
    const response = await fetch(RESEND_API_URL, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${this.resendApiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ from: this.from(), to: [to], subject, text }),
      signal: AbortSignal.timeout(SEND_TIMEOUT_MS),
    });

    if (!response.ok) {
      let detail = response.statusText;
      try {
        const body = (await response.json()) as { message?: string };
        detail = body.message ?? detail;
      } catch {
        // Keep the status text.
      }
      throw new Error(`Resend answered ${response.status}: ${detail}`);
    }
  }

  /** SMTP fallback, e.g. the local Mailpit catcher in development. */
  private async sendWithSmtp(
    to: string,
    subject: string,
    text: string,
  ): Promise<void> {
    const port = Number(this.configService.get<string>('SMTP_PORT') ?? 587);
    const user = this.configService.get<string>('SMTP_USER');
    const transporter = nodemailer.createTransport({
      host: this.configService.get<string>('SMTP_HOST', 'smtp.gmail.com'),
      port,
      // Implicit TLS on 465; STARTTLS (when offered) on the others.
      secure: port === 465,
      // Local catchers such as Mailpit take mail without a login.
      ...(user
        ? { auth: { user, pass: this.configService.get<string>('SMTP_PASS') } }
        : {}),
    });

    await transporter.sendMail({ from: this.from(), to, subject, text });
  }

  private from(): string {
    return this.configService.get<string>(
      'MAIL_FROM',
      'noreply@dreamkit.local',
    );
  }
}
