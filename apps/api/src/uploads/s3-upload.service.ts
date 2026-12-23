import { randomUUID } from 'crypto';
import {
  Injectable,
  Logger,
  ServiceUnavailableException,
} from '@nestjs/common';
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

interface StorageTarget {
  provider: 'r2' | 's3';
  client: S3Client;
  bucket: string;
  publicBaseUrl: string;
}

/**
 * Stores optimized images in S3-compatible object storage.
 *
 * Cloudflare R2 is used when `R2_ACCOUNT_ID` is set (endpoint
 * `https://<account>.r2.cloudflarestorage.com`, region `auto`). Otherwise the
 * legacy `AWS_*` S3 settings apply. With neither configured the API still
 * boots, and uploads answer 503 until storage is set up.
 */
@Injectable()
export class S3UploadService {
  private readonly logger = new Logger(S3UploadService.name);
  private readonly target: StorageTarget | null;
  /** Set when storage is configured but would hand out unusable links. */
  private readonly configError: string | null;

  constructor(private readonly configService: ConfigService) {
    this.target = this.resolveTarget();
    this.configError = this.target
      ? checkPublicBaseUrl(this.target.publicBaseUrl)
      : null;
    if (this.configError) {
      this.logger.error(`${this.configError} Image uploads are disabled.`);
    } else if (this.target) {
      this.logger.log(
        `Image uploads go to ${this.target.provider.toUpperCase()} bucket "${this.target.bucket}"`,
      );
    } else {
      this.logger.warn(
        'Object storage is not configured (set R2_* variables); image uploads are disabled.',
      );
    }
  }

  async uploadImage(file: Express.Multer.File): Promise<UploadedImage> {
    if (this.configError) {
      throw new ServiceUnavailableException(this.configError);
    }
    if (!this.target) {
      throw new ServiceUnavailableException(
        'Image storage is not configured on the server.',
      );
    }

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

    await this.target.client.send(
      new PutObjectCommand({
        Bucket: this.target.bucket,
        Key: key,
        Body: optimized,
        ContentType: OPTIMIZED_CONTENT_TYPE,
        CacheControl: 'public, max-age=31536000, immutable',
      }),
    );

    this.logger.log(`Uploaded image ${key} to bucket "${this.target.bucket}"`);

    return { key, url: `${this.target.publicBaseUrl}/${key}` };
  }

  private resolveTarget(): StorageTarget | null {
    const accountId = this.optional('R2_ACCOUNT_ID');
    if (accountId) {
      return {
        provider: 'r2',
        bucket: this.required('R2_BUCKET'),
        publicBaseUrl: trimSlashes(this.required('R2_PUBLIC_URL')),
        client: new S3Client({
          region: 'auto',
          endpoint:
            this.optional('R2_ENDPOINT') ??
            `https://${accountId}.r2.cloudflarestorage.com`,
          credentials: {
            accessKeyId: this.required('R2_ACCESS_KEY_ID'),
            secretAccessKey: this.required('R2_SECRET_ACCESS_KEY'),
          },
        }),
      };
    }

    const bucket = this.optional('AWS_S3_BUCKET');
    if (!bucket) {
      return null;
    }

    const region = this.required('AWS_REGION');
    const accessKeyId = this.optional('AWS_ACCESS_KEY_ID');
    const secretAccessKey = this.optional('AWS_SECRET_ACCESS_KEY');
    return {
      provider: 's3',
      bucket,
      publicBaseUrl: trimSlashes(
        this.optional('AWS_S3_PUBLIC_URL') ??
          `https://${bucket}.s3.${region}.amazonaws.com`,
      ),
      client: new S3Client({
        region,
        ...(accessKeyId && secretAccessKey
          ? { credentials: { accessKeyId, secretAccessKey } }
          : {}),
      }),
    };
  }

  private optional(key: string): string | undefined {
    const value = this.configService.get<string>(key)?.trim();
    return value ? value : undefined;
  }

  private required(key: string): string {
    const value = this.optional(key);
    if (!value) {
      throw new Error(`Missing required storage setting "${key}"`);
    }
    return value;
  }
}

/**
 * R2's S3 API host (`*.r2.cloudflarestorage.com`) only serves signed requests;
 * links on it answer "InvalidArgument: Authorization" in a browser. Public
 * links need the bucket's r2.dev subdomain or a custom domain.
 */
export function checkPublicBaseUrl(publicBaseUrl: string): string | null {
  let host: string;
  try {
    host = new URL(publicBaseUrl).hostname;
  } catch {
    return `R2_PUBLIC_URL / AWS_S3_PUBLIC_URL is not a valid URL.`;
  }
  if (host.endsWith('.r2.cloudflarestorage.com')) {
    return (
      'R2_PUBLIC_URL points at the private R2 API endpoint. Enable public ' +
      'access on the bucket and use its https://pub-….r2.dev URL or custom domain.'
    );
  }
  return null;
}

function trimSlashes(url: string): string {
  return url.replace(/\/+$/, '');
}
