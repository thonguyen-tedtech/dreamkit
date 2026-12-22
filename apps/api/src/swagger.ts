import { INestApplication } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';

export const BEARER_AUTH_SCHEME = 'bearer';
export const COOKIE_AUTH_SCHEME = 'cookie';

export function isSwaggerEnabled(configService: ConfigService): boolean {
  const explicit = configService.get<string>('SWAGGER_ENABLED');
  if (explicit !== undefined) {
    return explicit === 'true';
  }

  return configService.get<string>('NODE_ENV', 'development') !== 'production';
}

export function setupSwagger(
  app: INestApplication,
  configService: ConfigService,
): string | null {
  if (!isSwaggerEnabled(configService)) {
    return null;
  }

  const cookieName = configService.get<string>(
    'JWT_COOKIE_NAME',
    'access_token',
  );
  const swaggerPath = configService.get<string>('SWAGGER_PATH', 'docs');

  const config = new DocumentBuilder()
    .setTitle(configService.get<string>('SWAGGER_TITLE', 'dreamkit-api'))
    .setDescription(
      configService.get<string>(
        'SWAGGER_DESCRIPTION',
        'Dreamkit REST API documentation',
      ),
    )
    .setVersion(configService.get<string>('SWAGGER_VERSION', '0.1.0'))
    .addBearerAuth(
      {
        type: 'http',
        scheme: 'bearer',
        bearerFormat: 'JWT',
        description: 'JWT from POST /auth/login (Authorization header)',
      },
      BEARER_AUTH_SCHEME,
    )
    .addApiKey(
      {
        type: 'apiKey',
        in: 'cookie',
        name: cookieName,
        description: 'HttpOnly JWT cookie set by POST /auth/login',
      },
      COOKIE_AUTH_SCHEME,
    )
    .build();

  const document = SwaggerModule.createDocument(app, config);
  SwaggerModule.setup(swaggerPath, app, document, {
    useGlobalPrefix: true,
    swaggerOptions: {
      withCredentials: true,
      persistAuthorization: true,
    },
  });

  return swaggerPath;
}
