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

  private buildVerificationUrl(token: string): string {
    const port = this.configService.get<number>('PORT', 18000);
    return `http://localhost:${port}/api/auth/verify-email (POST with body: { "token": "${token}" })`;
  }

  private async sendMail(
    to: string,
    subject: string,
    text: string,
  ): Promise<void> {
    try {
      const transporter = nodemailer.createTransport({
        host: this.configService.get<string>('SMTP_HOST', 'smtp.gmail.com'),
        port: this.configService.get<number>('SMTP_PORT', 587),
        secure: false,
        auth: {
          user: this.configService.get<string>('SMTP_USER'),
          pass: this.configService.get<string>('SMTP_PASS'),
        },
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
    } catch (error) {
      this.logger.error(`Failed to send email to ${to}`, error);
    }
  }
}
