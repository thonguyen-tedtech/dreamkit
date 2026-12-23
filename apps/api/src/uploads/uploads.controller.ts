import { randomUUID } from 'crypto';
import * as fs from 'fs';
import {
  BadRequestException,
  Controller,
  Post,
  UnsupportedMediaTypeException,
  UploadedFile,
  UseInterceptors,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { FileInterceptor } from '@nestjs/platform-express';
import {
  ApiBearerAuth,
  ApiBody,
  ApiConsumes,
  ApiCookieAuth,
  ApiCreatedResponse,
  ApiForbiddenResponse,
  ApiOperation,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { diskStorage } from 'multer';
import { Roles } from '../auth/decorators/roles.decorator';
import { UserRole } from '../common/enums/user-role.enum';
import { BEARER_AUTH_SCHEME, COOKIE_AUTH_SCHEME } from '../swagger';
import { UploadImageResponseDto } from './dto/upload-image-response.dto';
import { S3UploadService } from './s3-upload.service';
import {
  ALLOWED_IMAGE_MIME_TYPES,
  IMAGE_EXTENSIONS,
  MAX_IMAGE_FILE_SIZE_BYTES,
} from './upload.constants';

const UPLOAD_BODY_SCHEMA = {
  schema: {
    type: 'object',
    properties: { file: { type: 'string', format: 'binary' } },
  },
} as const;

@Roles(UserRole.Admin)
@ApiTags('Uploads')
@ApiBearerAuth(BEARER_AUTH_SCHEME)
@ApiCookieAuth(COOKIE_AUTH_SCHEME)
@ApiUnauthorizedResponse({ description: 'Missing or invalid JWT' })
@ApiForbiddenResponse({ description: 'Admin role required' })
@Controller('uploads')
export class UploadsController {
  constructor(
    private readonly s3UploadService: S3UploadService,
    private readonly configService: ConfigService,
  ) {}

  @Post('image')
  @UseInterceptors(FileInterceptor('file'))
  @ApiOperation({
    summary: 'Upload an image (admin)',
    description:
      'Optimizes the image (resize + WebP re-encode) and stores it in Cloudflare R2 (or S3). Returns 503 when no storage is configured.',
  })
  @ApiConsumes('multipart/form-data')
  @ApiBody(UPLOAD_BODY_SCHEMA)
  @ApiCreatedResponse({
    description: 'Image uploaded',
    type: UploadImageResponseDto,
  })
  async uploadImage(
    @UploadedFile() file: Express.Multer.File,
  ): Promise<UploadImageResponseDto> {
    if (!file) {
      throw new BadRequestException('No file uploaded');
    }

    return this.s3UploadService.uploadImage(file);
  }

  @Post('local-image')
  @UseInterceptors(
    FileInterceptor('file', {
      storage: diskStorage({
        // Multer resolves this per-request; the interceptor's options object
        // is built once at class-decoration time, before Nest DI exists, so
        // ConfigService isn't reachable here — read the env var directly.
        destination: (_req, _file, callback) => {
          const uploadsDir = process.env.UPLOADS_DIR ?? './public/uploads';
          fs.mkdirSync(uploadsDir, { recursive: true });
          callback(null, uploadsDir);
        },
        filename: (_req, file, callback) => {
          // Extension from the checked MIME type, never the client's file
          // name: "x.html" sent as image/png must not be served as HTML.
          callback(
            null,
            `${randomUUID()}${IMAGE_EXTENSIONS[file.mimetype] ?? '.bin'}`,
          );
        },
      }),
      limits: { fileSize: MAX_IMAGE_FILE_SIZE_BYTES },
      fileFilter: (_req, file, callback) => {
        if (!ALLOWED_IMAGE_MIME_TYPES.includes(file.mimetype)) {
          callback(
            new UnsupportedMediaTypeException(
              `Unsupported file type "${file.mimetype}". Allowed: ${ALLOWED_IMAGE_MIME_TYPES.join(', ')}`,
            ),
            false,
          );
          return;
        }
        callback(null, true);
      },
    }),
  )
  @ApiOperation({
    summary: 'Upload an image to the local disk on this instance (admin)',
    description:
      "Saves the file under UPLOADS_DIR on the server's filesystem (e.g. an EC2 instance), served back from UPLOADS_BASE_URL. Use POST /uploads/image for R2 object storage instead.",
  })
  @ApiConsumes('multipart/form-data')
  @ApiBody(UPLOAD_BODY_SCHEMA)
  @ApiCreatedResponse({
    description: 'Image uploaded',
    type: UploadImageResponseDto,
  })
  uploadLocalImage(
    @UploadedFile() file: Express.Multer.File,
  ): UploadImageResponseDto {
    if (!file) {
      throw new BadRequestException('No file uploaded');
    }

    const baseUrl = this.configService.get<string>(
      'UPLOADS_BASE_URL',
      '/uploads',
    );

    return {
      key: file.filename,
      url: `${baseUrl}/${file.filename}`,
    };
  }
}
