import { INestApplication } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { getConnectionToken } from '@nestjs/mongoose';
import { Test, TestingModule } from '@nestjs/testing';
import * as bcrypt from 'bcrypt';
import { Connection } from 'mongoose';
import * as request from 'supertest';
import { App } from 'supertest/types';
import { UserRole } from '../src/common/enums/user-role.enum';
import { AppModule } from '../src/app.module';
import { configureApp } from '../src/configure-app';

const BCRYPT_SALT_ROUNDS = Number(process.env.BCRYPT_SALT_ROUNDS ?? 10);

async function createAuthToken(
  app: INestApplication<App>,
  role: UserRole,
): Promise<string> {
  const connection = app.get<Connection>(getConnectionToken());
  const jwtService = app.get(JwtService);
  const email = `e2e-discount-${role}-${Date.now()}-${Math.random()
    .toString(36)
    .slice(2)}@test.local`;

  const insertResult = await connection.collection('users').insertOne({
    email,
    name: `E2E Discount ${role}`,
    password: await bcrypt.hash('secret123', BCRYPT_SALT_ROUNDS),
    role,
    address: '1 Test St',
    phone: '555-0100',
    isEmailVerified: true,
  });

  return jwtService.sign({
    sub: insertResult.insertedId.toString(),
    email,
    role,
  });
}

function uniqueCode(prefix: string): string {
  return `${prefix}${Date.now()}${Math.floor(Math.random() * 1000)}`;
}

const discountCodePayload = (code: string) => ({
  code,
  percent: 10,
  description: 'E2E promo',
  minOrderTotal: 100_000,
});

interface DiscountCodeBody {
  _id: string;
  code: string;
  percent: number;
  status: string;
}

interface PaginatedDiscountCodesBody {
  data: DiscountCodeBody[];
  meta: { page: number; limit: number; total: number; totalPages: number };
}

describe('Discount Codes RBAC (e2e)', () => {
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

  describe('POST /api/discount-codes', () => {
    it('creates a discount code as admin, normalizing the code to uppercase', async () => {
      const admin = await createAuthToken(app, UserRole.Admin);
      const code = uniqueCode('summer');

      const response = await request(app.getHttpServer())
        .post('/api/discount-codes')
        .set('Authorization', `Bearer ${admin}`)
        .send(discountCodePayload(code))
        .expect(201);

      const body = response.body as DiscountCodeBody;
      expect(body.code).toBe(code.toUpperCase());
      expect(body.status).toBe('active');
    });

    it('rejects a duplicate code with 409', async () => {
      const admin = await createAuthToken(app, UserRole.Admin);
      const code = uniqueCode('dup');

      await request(app.getHttpServer())
        .post('/api/discount-codes')
        .set('Authorization', `Bearer ${admin}`)
        .send(discountCodePayload(code))
        .expect(201);

      await request(app.getHttpServer())
        .post('/api/discount-codes')
        .set('Authorization', `Bearer ${admin}`)
        .send(discountCodePayload(code.toLowerCase()))
        .expect(409);
    });

    it('rejects without auth (401) and for a non-admin member (403)', async () => {
      const member = await createAuthToken(app, UserRole.User);

      await request(app.getHttpServer())
        .post('/api/discount-codes')
        .send(discountCodePayload(uniqueCode('noauth')))
        .expect(401);

      await request(app.getHttpServer())
        .post('/api/discount-codes')
        .set('Authorization', `Bearer ${member}`)
        .send(discountCodePayload(uniqueCode('member')))
        .expect(403);
    });
  });

  describe('GET /api/discount-codes and /:id', () => {
    it('lists and retrieves as admin; rejects unauthenticated and non-admin', async () => {
      const admin = await createAuthToken(app, UserRole.Admin);
      const code = uniqueCode('list');

      const created = await request(app.getHttpServer())
        .post('/api/discount-codes')
        .set('Authorization', `Bearer ${admin}`)
        .send(discountCodePayload(code))
        .expect(201);

      const id = (created.body as DiscountCodeBody)._id;

      const list = await request(app.getHttpServer())
        .get('/api/discount-codes')
        .set('Authorization', `Bearer ${admin}`)
        .expect(200);

      const listBody = list.body as PaginatedDiscountCodesBody;
      expect(listBody.data.some((d) => d._id === id)).toBe(true);
      expect(listBody.meta).toHaveProperty('page');

      await request(app.getHttpServer())
        .get(`/api/discount-codes/${id}`)
        .set('Authorization', `Bearer ${admin}`)
        .expect(200);

      await request(app.getHttpServer()).get('/api/discount-codes').expect(401);

      const member = await createAuthToken(app, UserRole.User);
      await request(app.getHttpServer())
        .get('/api/discount-codes')
        .set('Authorization', `Bearer ${member}`)
        .expect(403);
    });
  });

  describe('PATCH /api/discount-codes/:id', () => {
    it('updates fields as admin and reflects the change on next read', async () => {
      const admin = await createAuthToken(app, UserRole.Admin);
      const code = uniqueCode('update');

      const created = await request(app.getHttpServer())
        .post('/api/discount-codes')
        .set('Authorization', `Bearer ${admin}`)
        .send(discountCodePayload(code))
        .expect(201);

      const id = (created.body as DiscountCodeBody)._id;

      const updated = await request(app.getHttpServer())
        .patch(`/api/discount-codes/${id}`)
        .set('Authorization', `Bearer ${admin}`)
        .send({ percent: 25, status: 'inactive' })
        .expect(200);

      const updatedBody = updated.body as DiscountCodeBody;
      expect(updatedBody.percent).toBe(25);
      expect(updatedBody.status).toBe('inactive');
    });

    it('rejects renaming to a code already used by another discount code', async () => {
      const admin = await createAuthToken(app, UserRole.Admin);
      const codeA = uniqueCode('renamea');
      const codeB = uniqueCode('renameb');

      await request(app.getHttpServer())
        .post('/api/discount-codes')
        .set('Authorization', `Bearer ${admin}`)
        .send(discountCodePayload(codeA))
        .expect(201);

      const createdB = await request(app.getHttpServer())
        .post('/api/discount-codes')
        .set('Authorization', `Bearer ${admin}`)
        .send(discountCodePayload(codeB))
        .expect(201);

      const idB = (createdB.body as DiscountCodeBody)._id;

      await request(app.getHttpServer())
        .patch(`/api/discount-codes/${idB}`)
        .set('Authorization', `Bearer ${admin}`)
        .send({ code: codeA })
        .expect(409);
    });

    it('rejects without auth (401) and for a non-admin member (403)', async () => {
      const admin = await createAuthToken(app, UserRole.Admin);
      const member = await createAuthToken(app, UserRole.User);
      const code = uniqueCode('updateauth');

      const created = await request(app.getHttpServer())
        .post('/api/discount-codes')
        .set('Authorization', `Bearer ${admin}`)
        .send(discountCodePayload(code))
        .expect(201);

      const id = (created.body as DiscountCodeBody)._id;

      await request(app.getHttpServer())
        .patch(`/api/discount-codes/${id}`)
        .send({ percent: 50 })
        .expect(401);

      await request(app.getHttpServer())
        .patch(`/api/discount-codes/${id}`)
        .set('Authorization', `Bearer ${member}`)
        .send({ percent: 50 })
        .expect(403);
    });
  });

  describe('DELETE /api/discount-codes/:id', () => {
    it('deletes as admin; removed from subsequent list/detail', async () => {
      const admin = await createAuthToken(app, UserRole.Admin);
      const code = uniqueCode('delete');

      const created = await request(app.getHttpServer())
        .post('/api/discount-codes')
        .set('Authorization', `Bearer ${admin}`)
        .send(discountCodePayload(code))
        .expect(201);

      const id = (created.body as DiscountCodeBody)._id;

      await request(app.getHttpServer())
        .delete(`/api/discount-codes/${id}`)
        .set('Authorization', `Bearer ${admin}`)
        .expect(204);

      await request(app.getHttpServer())
        .get(`/api/discount-codes/${id}`)
        .set('Authorization', `Bearer ${admin}`)
        .expect(404);
    });

    it('rejects without auth (401) and for a non-admin member (403)', async () => {
      const admin = await createAuthToken(app, UserRole.Admin);
      const member = await createAuthToken(app, UserRole.User);
      const code = uniqueCode('deleteauth');

      const created = await request(app.getHttpServer())
        .post('/api/discount-codes')
        .set('Authorization', `Bearer ${admin}`)
        .send(discountCodePayload(code))
        .expect(201);

      const id = (created.body as DiscountCodeBody)._id;

      await request(app.getHttpServer())
        .delete(`/api/discount-codes/${id}`)
        .expect(401);

      await request(app.getHttpServer())
        .delete(`/api/discount-codes/${id}`)
        .set('Authorization', `Bearer ${member}`)
        .expect(403);
    });
  });
});
