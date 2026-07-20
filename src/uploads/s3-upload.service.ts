import { randomUUID } from 'crypto';
import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PutObjectCommand, S3Client } from '@aws-sdk/client-s3';
import type { SharpConstructor } from 'sharp';

// sharp's published .d.ts is ESM-flavored (`export default`), which doesn't
// match its actual CJS runtime export (`module.exports = fn`); `require`
// gets the real callable, an ESM default import would be `undefined` here.
// eslint-disable-next-line @typescript-eslint/no-require-imports
const createSharp = require('sharp') as unknown as SharpConstructor;

const OPTIMIZED_CONTENT_TYPE = 'image/webp';
const MAX_DIMENSION_PX = 1920;
const WEBP_QUALITY = 80;

export interface UploadedImage {
  key: string;
  url: string;
}

@Injectable()
export class S3UploadService {
  private readonly logger = new Logger(S3UploadService.name);
  private readonly client: S3Client;
  private readonly bucket: string;
  private readonly publicBaseUrl: string | undefined;
  private readonly region: string;

  constructor(private readonly configService: ConfigService) {
    this.region = this.configService.getOrThrow<string>('AWS_REGION');
    this.bucket = this.configService.getOrThrow<string>('AWS_S3_BUCKET');
    this.publicBaseUrl = this.configService.get<string>('AWS_S3_PUBLIC_URL');

    const accessKeyId = this.configService.get<string>('AWS_ACCESS_KEY_ID');
    const secretAccessKey = this.configService.get<string>(
      'AWS_SECRET_ACCESS_KEY',
    );

    this.client = new S3Client({
      region: this.region,
      ...(accessKeyId && secretAccessKey
        ? { credentials: { accessKeyId, secretAccessKey } }
        : {}),
    });
  }

  async uploadImage(file: Express.Multer.File): Promise<UploadedImage> {
    const optimized = await createSharp(file.buffer)
      .rotate()
      .resize({
        width: MAX_DIMENSION_PX,
        height: MAX_DIMENSION_PX,
        fit: 'inside',
        withoutEnlargement: true,
      })
      .webp({ quality: WEBP_QUALITY })
      .toBuffer();

    const key = `uploads/${randomUUID()}.webp`;

    await this.client.send(
      new PutObjectCommand({
        Bucket: this.bucket,
        Key: key,
        Body: optimized,
        ContentType: OPTIMIZED_CONTENT_TYPE,
        CacheControl: 'public, max-age=31536000, immutable',
      }),
    );

    this.logger.log(`Uploaded image to s3://${this.bucket}/${key}`);

    return { key, url: this.buildPublicUrl(key) };
  }

  private buildPublicUrl(key: string): string {
    if (this.publicBaseUrl) {
      return `${this.publicBaseUrl.replace(/\/+$/, '')}/${key}`;
    }
    return `https://${this.bucket}.s3.${this.region}.amazonaws.com/${key}`;
  }
}
