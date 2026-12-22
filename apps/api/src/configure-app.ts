import { INestApplication, ValidationPipe } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { NestExpressApplication } from '@nestjs/platform-express';
import cookieParser = require('cookie-parser');
import { resolve } from 'path';
import { setupSwagger } from './swagger';

export function configureApp(app: INestApplication): string | null {
  const configService = app.get(ConfigService);

  app.use(cookieParser());
  app.setGlobalPrefix('api');
  (app as NestExpressApplication).useStaticAssets(
    resolve(configService.get<string>('UPLOADS_DIR', './public/uploads')),
    { prefix: configService.get<string>('UPLOADS_BASE_URL', '/uploads') },
  );
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
    }),
  );

  return setupSwagger(app, configService);
}
