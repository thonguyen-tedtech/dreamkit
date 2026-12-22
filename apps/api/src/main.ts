import { ConfigService } from '@nestjs/config';
import { NestFactory } from '@nestjs/core';
import { NestExpressApplication } from '@nestjs/platform-express';
import { AppModule } from './app.module';
import { configureApp } from './configure-app';

async function bootstrap() {
  const app = await NestFactory.create<NestExpressApplication>(AppModule);
  const configService = app.get(ConfigService);
  const swaggerPath = configureApp(app);

  const port = configService.get<number>('PORT', 18000);
  await app.listen(port);

  if (swaggerPath) {
    console.log(`Swagger docs: http://localhost:${port}/api/${swaggerPath}`);
  }
}
void bootstrap();
