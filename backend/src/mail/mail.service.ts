import {
  Injectable,
  Logger,
  ServiceUnavailableException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import * as nodemailer from 'nodemailer';

@Injectable()
export class MailService {
  private readonly logger = new Logger(MailService.name);
  private readonly transporter: nodemailer.Transporter;

  constructor(private readonly configService: ConfigService) {
    const smtpUrl = this.configService.get<string>('SMTP_URL');

    if (smtpUrl) {
      this.transporter = nodemailer.createTransport(smtpUrl, {
        connectionTimeout: 10000,
        greetingTimeout: 10000,
        socketTimeout: 10000,
      });
      return;
    }

    const host = this.configService.get<string>('SMTP_HOST');
    const port = Number(this.configService.get<string>('SMTP_PORT') || 0);
    const secure =
      (this.configService.get<string>('SMTP_SECURE') || 'false') === 'true';
    const user = this.configService.get<string>('SMTP_USER');
    const pass = this.configService.get<string>('SMTP_PASS');

    if (!host || !port) {
      throw new Error('SMTP is not configured: SMTP_HOST/SMTP_PORT missing');
    }

    this.transporter = nodemailer.createTransport({
      host,
      port,
      secure,
      auth: user ? { user, pass } : undefined,
      connectionTimeout: 10000,
      greetingTimeout: 10000,
      socketTimeout: 10000,
    });
  }

  async sendMail(params: {
    to: string;
    subject: string;
    html: string;
    text?: string;
  }) {
    const fromName = this.configService.get<string>('SMTP_FROM_NAME') || 'Salon';
    const fromEmail =
      this.configService.get<string>('SMTP_FROM_EMAIL') ||
      this.configService.get<string>('SMTP_USER');

    if (!fromEmail) {
      throw new Error('SMTP_FROM_EMAIL or SMTP_USER is required');
    }

    try {
      const info = await this.transporter.sendMail({
        from: `${fromName} <${fromEmail}>`,
        to: params.to,
        subject: params.subject,
        html: params.html,
        text: params.text,
      });

      return info;
    } catch (error) {
      this.logger.error('SMTP send failed', error);
      throw new ServiceUnavailableException(
        'Не удалось отправить письмо подтверждения',
      );
    }
  }
}