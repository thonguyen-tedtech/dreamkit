import * as fs from 'fs';
import { Module, UnsupportedMediaTypeException } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { MulterModule } from '@nestjs/platform-express';
import { diskStorage } from 'multer';
import { extname } from 'path';
import { randomUUID } from 'crypto';
import { UploadsController } from './uploads.controller';

const ALLOWED_MIME_TYPES = [
  'image/jpeg',
  'image/png',
  'image/webp',
  'image/gif',
];
const MAX_FILE_SIZE_BYTES = 5 * 1024 * 1024;

@Module({
  imports: [
    MulterModule.registerAsync({
      imports: [ConfigModule],
      inject: [ConfigService],
      useFactory: (configService: ConfigService) => {
        const uploadsDir = configService.get<string>(
          'UPLOADS_DIR',
          './public/uploads',
        );
        fs.mkdirSync(uploadsDir, { recursive: true });

        return {
          storage: diskStorage({
            destination: uploadsDir,
            filename: (_req, file, callback) => {
              callback(null, `${randomUUID()}${extname(file.originalname)}`);
            },
          }),
          limits: { fileSize: MAX_FILE_SIZE_BYTES },
          fileFilter: (_req, file, callback) => {
            if (!ALLOWED_MIME_TYPES.includes(file.mimetype)) {
              callback(
                new UnsupportedMediaTypeException(
                  `Unsupported file type "${file.mimetype}". Allowed: ${ALLOWED_MIME_TYPES.join(', ')}`,
                ),
                false,
              );
              return;
            }
            callback(null, true);
          },
        };
      },
    }),
  ],
  controllers: [UploadsController],
})
export class UploadsModule {}
