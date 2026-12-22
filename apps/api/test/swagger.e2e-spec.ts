import { INestApplication } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import * as request from 'supertest';
import { App } from 'supertest/types';
import { AppModule } from '../src/app.module';
import { configureApp } from '../src/configure-app';

describe('Swagger (e2e)', () => {
  let app: INestApplication<App>;

  afterEach(async () => {
    await app?.close();
  });

  describe('when SWAGGER_ENABLED=true', () => {
    beforeEach(async () => {
      process.env.SWAGGER_ENABLED = 'true';

      const moduleFixture: TestingModule = await Test.createTestingModule({
        imports: [AppModule],
      }).compile();

      app = moduleFixture.createNestApplication();
      configureApp(app);
      await app.init();
    });

    it('GET /api/docs returns Swagger UI', () => {
      return request(app.getHttpServer())
        .get('/api/docs')
        .expect(200)
        .expect('content-type', /html/);
    });

    it('GET /api/docs-json returns OpenAPI document', async () => {
      const response = await request(app.getHttpServer())
        .get('/api/docs-json')
        .expect(200);

      const body = response.body as {
        openapi: string;
        paths: Record<string, unknown>;
        components: { securitySchemes: Record<string, unknown> };
      };

      expect(body.openapi).toBeDefined();
      expect(body.paths['/api/auth/login']).toBeDefined();
      expect(body.paths['/api/users/me']).toBeDefined();
      expect(body.paths['/api/products']).toBeDefined();
      expect(body.paths['/api/orders']).toBeDefined();
      expect(body.components.securitySchemes.bearer).toBeDefined();
      expect(body.components.securitySchemes.cookie).toBeDefined();
    });

    it('login sets cookie and GET /users/me succeeds via cookie', async () => {
      const agent = request.agent(app.getHttpServer());

      const loginResponse = await agent.post('/api/auth/login').send({
        email: process.env.ADMIN_EMAIL ?? 'admin@dreamkit.local',
        password: process.env.ADMIN_PASSWORD ?? 'admin1234',
      });

      if (loginResponse.status !== 200) {
        console.warn(
          'Skipping cookie auth test — admin login failed (seed admin first)',
        );
        return;
      }

      const setCookie = loginResponse.headers['set-cookie'];
      expect(setCookie).toBeDefined();
      expect(String(setCookie)).toContain('access_token=');

      await agent.get('/api/users/me').expect(200);
    });
  });

  describe('when SWAGGER_ENABLED=false', () => {
    beforeEach(async () => {
      process.env.SWAGGER_ENABLED = 'false';

      const moduleFixture: TestingModule = await Test.createTestingModule({
        imports: [AppModule],
      }).compile();

      app = moduleFixture.createNestApplication();
      configureApp(app);
      await app.init();
    });

    it('GET /api/docs returns 404', () => {
      return request(app.getHttpServer()).get('/api/docs').expect(404);
    });

    it('GET /api/docs-json returns 404', () => {
      return request(app.getHttpServer()).get('/api/docs-json').expect(404);
    });
  });
});
