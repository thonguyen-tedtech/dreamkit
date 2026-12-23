import { ServiceUnavailableException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Test, TestingModule } from '@nestjs/testing';
import { PutObjectCommand, S3Client } from '@aws-sdk/client-s3';
import type { SharpConstructor } from 'sharp';
import { S3UploadService } from './s3-upload.service';

// eslint-disable-next-line @typescript-eslint/no-require-imports
const createSharp = require('sharp') as unknown as SharpConstructor;

const mockSend = jest.fn<Promise<object>, [PutObjectCommand]>();
mockSend.mockResolvedValue({});

jest.mock('@aws-sdk/client-s3', () => {
  const actual =
    jest.requireActual<typeof import('@aws-sdk/client-s3')>(
      '@aws-sdk/client-s3',
    );
  return {
    ...actual,
    S3Client: jest.fn().mockImplementation(() => ({ send: mockSend })),
  };
});

describe('S3UploadService', () => {
  const awsConfig: Record<string, string> = {
    AWS_REGION: 'ap-southeast-1',
    AWS_S3_BUCKET: 'dreamkit-assets',
    AWS_ACCESS_KEY_ID: 'test-key',
    AWS_SECRET_ACCESS_KEY: 'test-secret',
    AWS_S3_PUBLIC_URL: '',
  };

  const r2Config: Record<string, string> = {
    R2_ACCOUNT_ID: 'acc123',
    R2_BUCKET: 'dreamkit-products',
    R2_ACCESS_KEY_ID: 'r2-key',
    R2_SECRET_ACCESS_KEY: 'r2-secret',
    R2_PUBLIC_URL: 'https://images.dreamkit.vn/',
  };

  const buildFile = async (): Promise<Express.Multer.File> => {
    const buffer = await createSharp({
      create: {
        width: 10,
        height: 10,
        channels: 3,
        background: { r: 255, g: 0, b: 0 },
      },
    })
      .png()
      .toBuffer();

    return { buffer, mimetype: 'image/png' } as Express.Multer.File;
  };

  const createService = async (
    config: Record<string, string>,
  ): Promise<S3UploadService> => {
    const mockConfigService = {
      get: jest.fn((key: string) => config[key]),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        S3UploadService,
        { provide: ConfigService, useValue: mockConfigService },
      ],
    }).compile();

    return module.get(S3UploadService);
  };

  beforeEach(() => {
    mockSend.mockClear();
    (S3Client as unknown as jest.Mock).mockClear();
  });

  describe('Cloudflare R2', () => {
    it('points the S3 client at the account R2 endpoint with region auto', async () => {
      await createService(r2Config);

      expect(S3Client).toHaveBeenCalledWith({
        region: 'auto',
        endpoint: 'https://acc123.r2.cloudflarestorage.com',
        credentials: { accessKeyId: 'r2-key', secretAccessKey: 'r2-secret' },
      });
    });

    it('honours an explicit R2_ENDPOINT (e.g. EU jurisdiction)', async () => {
      await createService({
        ...r2Config,
        R2_ENDPOINT: 'https://acc123.eu.r2.cloudflarestorage.com',
      });

      expect(S3Client).toHaveBeenCalledWith(
        expect.objectContaining({
          endpoint: 'https://acc123.eu.r2.cloudflarestorage.com',
        }),
      );
    });

    it('takes precedence over AWS settings', async () => {
      await createService({ ...awsConfig, ...r2Config });

      expect(S3Client).toHaveBeenCalledWith(
        expect.objectContaining({ region: 'auto' }),
      );
    });

    it('uploads webp to the R2 bucket and returns the public URL', async () => {
      const service = await createService(r2Config);

      const result = await service.uploadImage(await buildFile());

      const [command] = mockSend.mock.calls[0];
      expect(command.input.Bucket).toBe('dreamkit-products');
      expect(command.input.ContentType).toBe('image/webp');
      expect(command.input.Key).toMatch(/^uploads\/.+\.webp$/);
      expect(result.url).toBe(`https://images.dreamkit.vn/${result.key}`);
    });

    it.each([
      'R2_BUCKET',
      'R2_ACCESS_KEY_ID',
      'R2_SECRET_ACCESS_KEY',
      'R2_PUBLIC_URL',
    ])('fails fast when %s is missing', async (key) => {
      await expect(createService({ ...r2Config, [key]: '' })).rejects.toThrow(
        key,
      );
    });
  });

  describe('public URL check', () => {
    it('refuses uploads when R2_PUBLIC_URL is the private R2 API endpoint', async () => {
      const service = await createService({
        ...r2Config,
        R2_PUBLIC_URL:
          'https://acc123.r2.cloudflarestorage.com/dreamkit-products',
      });

      await expect(service.uploadImage(await buildFile())).rejects.toThrow(
        ServiceUnavailableException,
      );
      expect(mockSend).not.toHaveBeenCalled();
    });

    it('accepts the bucket r2.dev subdomain', async () => {
      const service = await createService({
        ...r2Config,
        R2_PUBLIC_URL: 'https://pub-0123abcd.r2.dev',
      });

      const result = await service.uploadImage(await buildFile());

      expect(result.url).toBe(`https://pub-0123abcd.r2.dev/${result.key}`);
    });
  });

  describe('AWS S3 (legacy)', () => {
    it('constructs an S3Client with region and static credentials', async () => {
      await createService(awsConfig);

      expect(S3Client).toHaveBeenCalledWith({
        region: 'ap-southeast-1',
        credentials: {
          accessKeyId: 'test-key',
          secretAccessKey: 'test-secret',
        },
      });
    });

    it('omits credentials and falls back to the default provider chain when unset', async () => {
      await createService({
        ...awsConfig,
        AWS_ACCESS_KEY_ID: '',
        AWS_SECRET_ACCESS_KEY: '',
      });

      expect(S3Client).toHaveBeenCalledWith({ region: 'ap-southeast-1' });
    });

    it('optimizes the image to webp and uploads it to S3', async () => {
      const service = await createService(awsConfig);

      const result = await service.uploadImage(await buildFile());

      expect(mockSend).toHaveBeenCalledTimes(1);
      const [command] = mockSend.mock.calls[0];
      expect(command.input.Bucket).toBe('dreamkit-assets');
      expect(Buffer.isBuffer(command.input.Body)).toBe(true);
      expect(result.key).toBe(command.input.Key);
      expect(result.url).toBe(
        `https://dreamkit-assets.s3.ap-southeast-1.amazonaws.com/${result.key}`,
      );
    });

    it('builds the public URL from AWS_S3_PUBLIC_URL when configured', async () => {
      const service = await createService({
        ...awsConfig,
        AWS_S3_PUBLIC_URL: 'https://cdn.example.com/',
      });

      const result = await service.uploadImage(await buildFile());

      expect(result.url).toBe(`https://cdn.example.com/${result.key}`);
    });
  });

  it('boots without storage and rejects uploads with 503', async () => {
    const service = await createService({});

    expect(S3Client).not.toHaveBeenCalled();
    await expect(service.uploadImage(await buildFile())).rejects.toBeInstanceOf(
      ServiceUnavailableException,
    );
  });
});
