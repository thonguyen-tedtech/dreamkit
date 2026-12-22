import { INestApplication } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { Test, TestingModule } from '@nestjs/testing';
import * as bcrypt from 'bcrypt';
import * as request from 'supertest';
import { App } from 'supertest/types';
import { DataSource } from 'typeorm';
import { UserRole } from '../src/common/enums/user-role.enum';
import { AppModule } from '../src/app.module';
import { configureApp } from '../src/configure-app';
import { User } from '../src/users/entities/user.entity';

const BCRYPT_SALT_ROUNDS = Number(process.env.BCRYPT_SALT_ROUNDS ?? 10);

const productPayload = {
  name: 'RBAC Widget',
  price: 210_000,
  category: 'Set quần áo bóng đá',
  colors: ['blue'],
  primaryColor: 'blue',
  image: '/uploads/rbac-test.jpg',
  type: 'set',
  stock: 10,
};

interface PaginatedProductsBody {
  data: Array<Record<string, unknown>>;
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

describe('Products RBAC (e2e)', () => {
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

  it('GET /api/products is public', async () => {
    const response = await request(app.getHttpServer())
      .get('/api/products')
      .expect(200);

    const body = response.body as PaginatedProductsBody;
    expect(body).toHaveProperty('data');
    expect(body).toHaveProperty('meta');
    expect(Array.isArray(body.data)).toBe(true);
  });

  it('GET /api/products returns paginated envelope with defaults', async () => {
    const response = await request(app.getHttpServer())
      .get('/api/products')
      .expect(200);

    const body = response.body as PaginatedProductsBody;
    expect(body.meta.page).toBe(1);
    expect(body.meta.limit).toBe(20);
    expect(typeof body.meta.total).toBe('number');
    expect(typeof body.meta.totalPages).toBe('number');
  });

  it('GET /api/products accepts page and limit query params', async () => {
    const response = await request(app.getHttpServer())
      .get('/api/products?page=1&limit=5')
      .expect(200);

    const body = response.body as PaginatedProductsBody;
    expect(body.meta.page).toBe(1);
    expect(body.meta.limit).toBe(5);
    expect(body.data.length).toBeLessThanOrEqual(5);
  });

  it('GET /api/products returns 400 for invalid pagination params', () => {
    return request(app.getHttpServer())
      .get('/api/products?page=0&limit=200')
      .expect(400);
  });

  it('GET /api/products returns catalog fields when seeded', async () => {
    const response = await request(app.getHttpServer())
      .get('/api/products')
      .expect(200);

    const { data: products } = response.body as PaginatedProductsBody;

    if (products.length === 0) {
      return;
    }

    const product = products[0];
    expect(product).toHaveProperty('name');
    expect(product).toHaveProperty('price');
    expect(product).toHaveProperty('category');
    expect(product).toHaveProperty('colors');
    expect(product).toHaveProperty('image');
    expect(product).toHaveProperty('type');
    expect(product).toHaveProperty('stock');
  });

  it('GET /api/products/:id returns 404 for unknown id', () => {
    return request(app.getHttpServer())
      .get('/api/products/3f6c2a4e-8b1d-4c7a-9e2f-1a5b6c7d8e9f')
      .expect(404);
  });

  it('GET /api/products/:id returns 400 for invalid id', () => {
    return request(app.getHttpServer())
      .get('/api/products/not-a-valid-id')
      .expect(400);
  });

  it('POST /api/products without auth returns 401', () => {
    return request(app.getHttpServer())
      .post('/api/products')
      .send({
        name: 'Test Product',
        price: 210_000,
        category: 'Set quần áo bóng đá',
        colors: ['green'],
        primaryColor: 'green',
        image: '/uploads/test.jpg',
        type: 'set',
      })
      .expect(401);
  });

  it('POST /api/products with admin token succeeds', async () => {
    const token = await loginAdmin(app);
    expect(token).toBeDefined();

    await request(app.getHttpServer())
      .post('/api/products')
      .set('Authorization', `Bearer ${token}`)
      .send(productPayload)
      .expect(201);
  });

  it('POST /api/products accepts collectionName and collectionImages', async () => {
    const token = await loginAdmin(app);

    const response = await request(app.getHttpServer())
      .post('/api/products')
      .set('Authorization', `Bearer ${token}`)
      .send({
        ...productPayload,
        collectionName: 'Storm Collection',
        collectionImages: [
          { url: '/uploads/storm-1.jpg', color: 'green', position: 0 },
          { url: '/uploads/storm-2.jpg', color: 'black', position: 1 },
        ],
      })
      .expect(201);

    const product = response.body as Record<string, unknown>;
    expect(product.collectionName).toBe('Storm Collection');
    expect(product.collectionImages).toEqual([
      expect.objectContaining({
        url: '/uploads/storm-1.jpg',
        color: 'green',
        position: 0,
      }),
      expect.objectContaining({
        url: '/uploads/storm-2.jpg',
        color: 'black',
        position: 1,
      }),
    ]);
  });

  it('POST /api/products with non-admin token returns 403', async () => {
    const token = await loginRegularUser(app);
    expect(token).toBeDefined();

    await request(app.getHttpServer())
      .post('/api/products')
      .set('Authorization', `Bearer ${token}`)
      .send(productPayload)
      .expect(403);
  });

  it('PATCH and DELETE with non-admin token return 403', async () => {
    const adminToken = await loginAdmin(app);
    const userToken = await loginRegularUser(app);
    expect(adminToken).toBeDefined();
    expect(userToken).toBeDefined();

    const createResponse = await request(app.getHttpServer())
      .post('/api/products')
      .set('Authorization', `Bearer ${adminToken}`)
      .send(productPayload)
      .expect(201);

    const productId = (createResponse.body as { id: string }).id;

    await request(app.getHttpServer())
      .patch(`/api/products/${productId}`)
      .set('Authorization', `Bearer ${userToken}`)
      .send({ name: 'Forbidden Update' })
      .expect(403);

    await request(app.getHttpServer())
      .delete(`/api/products/${productId}`)
      .set('Authorization', `Bearer ${userToken}`)
      .expect(403);
  });
});
