import { INestApplication } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { Test, TestingModule } from '@nestjs/testing';
import * as bcrypt from 'bcrypt';
import * as request from 'supertest';
import { App } from 'supertest/types';
import { DataSource } from 'typeorm';
import { UserRole } from '../src/common/enums/user-role.enum';
import { ContactStatus } from '../src/common/enums/contact-status.enum';
import { AppModule } from '../src/app.module';
import { configureApp } from '../src/configure-app';
import { User } from '../src/users/entities/user.entity';

const BCRYPT_SALT_ROUNDS = Number(process.env.BCRYPT_SALT_ROUNDS ?? 10);

const contactPayload = {
  name: 'Jane Doe',
  phone: '0905123456',
  message: 'Hi, do you have this jersey in size M?',
};

interface PaginatedContactsBody {
  data: Array<{ phone: string } & Record<string, unknown>>;
  meta: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
}

async function createAuthToken(
  app: INestApplication<App>,
  role: UserRole,
): Promise<string> {
  const connection = app.get(DataSource);
  const jwtService = app.get(JwtService);
  const email = `e2e-${role}-${Date.now()}-${Math.random()
    .toString(36)
    .slice(2)}@test.local`;

  const insertResult = await connection.getRepository(User).save({
    email,
    name: `E2E ${role}`,
    password: await bcrypt.hash('secret123', BCRYPT_SALT_ROUNDS),
    role,
    address: '1 Test St',
    phone: '555-0100',
    isEmailVerified: true,
  });

  return jwtService.sign({
    sub: insertResult.id,
    email,
    role,
  });
}

async function loginAdmin(app: INestApplication<App>): Promise<string> {
  return createAuthToken(app, UserRole.Admin);
}

async function loginRegularUser(app: INestApplication<App>): Promise<string> {
  return createAuthToken(app, UserRole.User);
}

async function submitContact(
  app: INestApplication<App>,
  overrides: Partial<typeof contactPayload> = {},
): Promise<string> {
  const response = await request(app.getHttpServer())
    .post('/api/contacts')
    .send({ ...contactPayload, ...overrides })
    .expect(201);

  return (response.body as { id: string }).id;
}

describe('Contacts RBAC (e2e)', () => {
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

  it('POST /api/contacts is public and returns a confirmation without status', async () => {
    const response = await request(app.getHttpServer())
      .post('/api/contacts')
      .send(contactPayload)
      .expect(201);

    const body = response.body as Record<string, unknown>;
    expect(body).toHaveProperty('id');
    expect(body).toHaveProperty('createdAt');
    expect(body).not.toHaveProperty('status');
  });

  it('POST /api/contacts returns 400 for missing required fields', () => {
    return request(app.getHttpServer())
      .post('/api/contacts')
      .send({ name: 'Jane Doe' })
      .expect(400);
  });

  it('POST /api/contacts returns 400 without a phone', () => {
    return request(app.getHttpServer())
      .post('/api/contacts')
      .send({ name: contactPayload.name, message: contactPayload.message })
      .expect(400);
  });

  it('POST /api/contacts returns 400 for an email (no longer collected)', () => {
    return request(app.getHttpServer())
      .post('/api/contacts')
      .send({ ...contactPayload, email: 'jane.doe@example.com' })
      .expect(400);
  });

  it('GET /api/contacts without auth returns 401', () => {
    return request(app.getHttpServer()).get('/api/contacts').expect(401);
  });

  it('GET /api/contacts with non-admin token returns 403', async () => {
    const token = await loginRegularUser(app);

    await request(app.getHttpServer())
      .get('/api/contacts')
      .set('Authorization', `Bearer ${token}`)
      .expect(403);
  });

  it('GET /api/contacts with admin token returns paginated envelope', async () => {
    const token = await loginAdmin(app);
    await submitContact(app);

    const response = await request(app.getHttpServer())
      .get('/api/contacts')
      .set('Authorization', `Bearer ${token}`)
      .expect(200);

    const body = response.body as PaginatedContactsBody;
    expect(body).toHaveProperty('data');
    expect(body).toHaveProperty('meta');
    expect(body.meta.page).toBe(1);
    expect(body.meta.limit).toBe(20);
    expect(body.data.length).toBeGreaterThan(0);
  });

  it('GET /api/contacts/:id with admin token returns contact details', async () => {
    const token = await loginAdmin(app);
    const id = await submitContact(app);

    const response = await request(app.getHttpServer())
      .get(`/api/contacts/${id}`)
      .set('Authorization', `Bearer ${token}`)
      .expect(200);

    expect((response.body as { phone: string }).phone).toBe(
      contactPayload.phone,
    );
    expect((response.body as { status: string }).status).toBe(
      ContactStatus.Unread,
    );
  });

  it('GET /api/contacts/:id returns 404 for unknown id', async () => {
    const token = await loginAdmin(app);

    await request(app.getHttpServer())
      .get('/api/contacts/1234567890123456789')
      .set('Authorization', `Bearer ${token}`)
      .expect(404);
  });

  it('GET /api/contacts/:id returns 400 for invalid id', async () => {
    const token = await loginAdmin(app);

    await request(app.getHttpServer())
      .get('/api/contacts/not-a-valid-id')
      .set('Authorization', `Bearer ${token}`)
      .expect(400);
  });

  it('PATCH /api/contacts/:id/status without auth returns 401', async () => {
    const id = await submitContact(app);

    await request(app.getHttpServer())
      .patch(`/api/contacts/${id}/status`)
      .send({ status: ContactStatus.Read })
      .expect(401);
  });

  it('PATCH /api/contacts/:id/status with non-admin token returns 403', async () => {
    const userToken = await loginRegularUser(app);
    const id = await submitContact(app);

    await request(app.getHttpServer())
      .patch(`/api/contacts/${id}/status`)
      .set('Authorization', `Bearer ${userToken}`)
      .send({ status: ContactStatus.Read })
      .expect(403);
  });

  it('PATCH /api/contacts/:id/status with admin token marks the contact read and is idempotent', async () => {
    const adminToken = await loginAdmin(app);
    const id = await submitContact(app);

    const firstUpdate = await request(app.getHttpServer())
      .patch(`/api/contacts/${id}/status`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ status: ContactStatus.Read })
      .expect(200);

    expect((firstUpdate.body as { status: string }).status).toBe(
      ContactStatus.Read,
    );

    const secondUpdate = await request(app.getHttpServer())
      .patch(`/api/contacts/${id}/status`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ status: ContactStatus.Read })
      .expect(200);

    expect((secondUpdate.body as { status: string }).status).toBe(
      ContactStatus.Read,
    );

    const detail = await request(app.getHttpServer())
      .get(`/api/contacts/${id}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(200);

    expect((detail.body as { status: string }).status).toBe(ContactStatus.Read);
  });

  it('PATCH /api/contacts/:id/status returns 404 for unknown id', async () => {
    const adminToken = await loginAdmin(app);

    await request(app.getHttpServer())
      .patch('/api/contacts/1234567890123456789/status')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ status: ContactStatus.Read })
      .expect(404);
  });
});
