import { ConfigService } from '@nestjs/config';
import { Test } from '@nestjs/testing';
import * as nodemailer from 'nodemailer';
import { MailService } from './mail.service';

jest.mock('nodemailer', () => ({ createTransport: jest.fn() }));

describe('MailService', () => {
  const fetchMock = jest.fn<Promise<Response>, [string, RequestInit]>();
  const smtpSend = jest.fn().mockResolvedValue({});

  async function create(config: Record<string, string | undefined>) {
    const moduleRef = await Test.createTestingModule({
      providers: [
        MailService,
        {
          provide: ConfigService,
          useValue: {
            get: (key: string, fallback?: unknown) => config[key] ?? fallback,
          },
        },
      ],
    }).compile();
    return moduleRef.get(MailService);
  }

  const realFetch = global.fetch;
  afterAll(() => {
    global.fetch = realFetch;
  });

  beforeEach(() => {
    jest.clearAllMocks();
    global.fetch = fetchMock;
    (nodemailer.createTransport as jest.Mock).mockReturnValue({
      sendMail: smtpSend,
    });
  });

  it('sends through the Resend API when RESEND_API_KEY is set', async () => {
    fetchMock.mockResolvedValue(
      new Response(JSON.stringify({ id: 'email-1' }), { status: 200 }),
    );
    const service = await create({
      RESEND_API_KEY: 're_test',
      MAIL_FROM: 'Dreamkit <noreply@dreamkit.vn>',
    });

    const sent = await service.sendTotpResetEmail(
      'owner@dreamkit.vn',
      'admin@dreamkit.vn',
      'https://admin.dreamkit.vn/reset-otp/?token=abc',
      30,
    );

    expect(sent).toBe(true);
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe('https://api.resend.com/emails');
    expect((init.headers as Record<string, string>).Authorization).toBe(
      'Bearer re_test',
    );
    const body = JSON.parse(init.body as string) as Record<string, unknown>;
    expect(body).toMatchObject({
      from: 'Dreamkit <noreply@dreamkit.vn>',
      to: ['owner@dreamkit.vn'],
    });
    expect(body.text).toContain('reset-otp/?token=abc');
    expect(nodemailer.createTransport).not.toHaveBeenCalled();
  });

  it('reports a Resend error instead of throwing', async () => {
    fetchMock.mockResolvedValue(
      new Response(JSON.stringify({ message: 'domain not verified' }), {
        status: 403,
      }),
    );
    const service = await create({ RESEND_API_KEY: 're_test' });

    expect(
      await service.sendTotpResetEmail('a@b.vn', 'c@d.vn', 'https://x', 30),
    ).toBe(false);
  });

  it('falls back to SMTP without a Resend key', async () => {
    const service = await create({ SMTP_HOST: 'mailpit', SMTP_PORT: '1025' });

    expect(
      await service.sendTotpResetEmail('a@b.vn', 'c@d.vn', 'https://x', 30),
    ).toBe(true);
    expect(nodemailer.createTransport).toHaveBeenCalledWith({
      host: 'mailpit',
      port: 1025,
      secure: false,
    });
    expect(fetchMock).not.toHaveBeenCalled();
  });
});
