import { INestApplication, ValidationPipe } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { NestExpressApplication } from '@nestjs/platform-express';
import cookieParser = require('cookie-parser');
import type { NextFunction, Request, Response } from 'express';
import { resolve } from 'path';
import { csrfGuard } from './auth/csrf.middleware';
import { setupSwagger } from './swagger';

/** Baseline headers for a JSON API (Swagger UI keeps working). */
function securityHeaders(
  _req: Request,
  res: Response,
  next: NextFunction,
): void {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('Referrer-Policy', 'no-referrer');
  res.setHeader('Cross-Origin-Resource-Policy', 'same-site');
  next();
}

export function configureApp(app: INestApplication): string | null {
  const configService = app.get(ConfigService);

  const express = app as NestExpressApplication;
  // Client IP for rate limits: trust X-Forwarded-For only from proxies on
  // private networks (the Next.js apps in Docker). Override with TRUST_PROXY.
  express.set(
    'trust proxy',
    configService.get<string>(
      'TRUST_PROXY',
      'loopback, linklocal, uniquelocal',
    ),
  );
  express.disable('x-powered-by');
  app.use(securityHeaders);
  app.use(cookieParser());
  app.use(
    csrfGuard(configService.get<string>('JWT_COOKIE_NAME', 'access_token')),
  );
  app.setGlobalPrefix('api');
  express.useStaticAssets(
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
