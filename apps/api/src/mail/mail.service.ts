import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import * as nodemailer from 'nodemailer';

@Injectable()
export class MailService {
  private readonly logger = new Logger(MailService.name);

  constructor(private readonly configService: ConfigService) {}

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
      const port = Number(this.configService.get<string>('SMTP_PORT') ?? 587);
      const user = this.configService.get<string>('SMTP_USER');
      const transporter = nodemailer.createTransport({
        host: this.configService.get<string>('SMTP_HOST', 'smtp.gmail.com'),
        port,
        // Implicit TLS on 465; STARTTLS (when offered) on the others.
        secure: port === 465,
        // Local catchers such as Mailpit take mail without a login.
        ...(user
          ? {
              auth: { user, pass: this.configService.get<string>('SMTP_PASS') },
            }
          : {}),
      });

      await transporter.sendMail({
        from: this.configService.get<string>(
          'MAIL_FROM',
          'noreply@dreamkit.local',
        ),
        to,
        subject,
        text,
      });
      return true;
    } catch (error) {
      this.logger.error(`Failed to send email to ${to}`, error);
      return false;
    }
  }
}
