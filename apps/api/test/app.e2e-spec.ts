import { INestApplication } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import * as request from 'supertest';
import { App } from 'supertest/types';
import { AppModule } from '../src/app.module';
import { configureApp } from '../src/configure-app';

describe('App (e2e)', () => {
  let app: INestApplication<App>;

  beforeEach(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleFixture.createNestApplication();
    configureApp(app);
    await app.init();
  });

  afterEach(async () => {
    await app.close();
  });

  it('GET /api/products returns 200 with paginated envelope', async () => {
    const response = await request(app.getHttpServer())
      .get('/api/products')
      .expect(200);

    const body = response.body as {
      data: unknown[];
      meta: {
        page: number;
        limit: number;
        total: number;
        totalPages: number;
      };
    };

    expect(Array.isArray(body.data)).toBe(true);
    expect(body.meta.page).toEqual(expect.any(Number));
    expect(body.meta.limit).toEqual(expect.any(Number));
    expect(body.meta.total).toEqual(expect.any(Number));
    expect(body.meta.totalPages).toEqual(expect.any(Number));
  });
});
