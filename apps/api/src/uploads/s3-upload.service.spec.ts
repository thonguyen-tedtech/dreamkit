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
  const baseConfig: Record<string, string> = {
    AWS_REGION: 'ap-southeast-1',
    AWS_S3_BUCKET: 'dreamkit-assets',
    AWS_ACCESS_KEY_ID: 'test-key',
    AWS_SECRET_ACCESS_KEY: 'test-secret',
    AWS_S3_PUBLIC_URL: '',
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
    overrides: Record<string, string> = {},
  ): Promise<S3UploadService> => {
    const config = { ...baseConfig, ...overrides };
    const mockConfigService = {
      get: jest.fn((key: string) => config[key]),
      getOrThrow: jest.fn((key: string) => {
        const value = config[key];
        if (value === undefined) {
          throw new Error(`Missing config "${key}"`);
        }
        return value;
      }),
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

  it('constructs an S3Client with region and static credentials', async () => {
    await createService();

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
      AWS_ACCESS_KEY_ID: '',
      AWS_SECRET_ACCESS_KEY: '',
    });

    expect(S3Client).toHaveBeenCalledWith({ region: 'ap-southeast-1' });
  });

  it('optimizes the image to webp and uploads it to S3', async () => {
    const service = await createService();
    const file = await buildFile();

    const result = await service.uploadImage(file);

    expect(mockSend).toHaveBeenCalledTimes(1);
    const [command] = mockSend.mock.calls[0];
    expect(command.input.Bucket).toBe('dreamkit-assets');
    expect(command.input.ContentType).toBe('image/webp');
    expect(command.input.Key).toMatch(/^uploads\/.+\.webp$/);
    expect(Buffer.isBuffer(command.input.Body)).toBe(true);

    expect(result.key).toBe(command.input.Key);
    expect(result.url).toBe(
      `https://dreamkit-assets.s3.ap-southeast-1.amazonaws.com/${result.key}`,
    );
  });

  it('builds the public URL from AWS_S3_PUBLIC_URL when configured', async () => {
    const service = await createService({
      AWS_S3_PUBLIC_URL: 'https://cdn.example.com/',
    });
    const file = await buildFile();

    const result = await service.uploadImage(file);

    expect(result.url).toBe(`https://cdn.example.com/${result.key}`);
  });
});
