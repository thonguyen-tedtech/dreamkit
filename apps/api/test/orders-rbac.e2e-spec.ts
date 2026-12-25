import { INestApplication } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { Test, TestingModule } from '@nestjs/testing';
import * as bcrypt from 'bcrypt';
import * as request from 'supertest';
import { App } from 'supertest/types';
import { DataSource } from 'typeorm';
import { DiscountCodeStatus } from '../src/common/enums/discount-code-status.enum';
import { ProductType } from '../src/common/enums/product-type.enum';
import { UserRole } from '../src/common/enums/user-role.enum';
import { AppModule } from '../src/app.module';
import { configureApp } from '../src/configure-app';
import { User } from '../src/users/entities/user.entity';
import { Product } from '../src/products/entities/product.entity';
import { DiscountCode } from '../src/discount-codes/entities/discount-code.entity';

const BCRYPT_SALT_ROUNDS = Number(process.env.BCRYPT_SALT_ROUNDS ?? 10);

function orderItem(productId: string, quantity = 1) {
  return {
    productId,
    customizationDetails: [{ size: 'M', quantity }],
  };
}

async function createAuthToken(
  app: INestApplication<App>,
  role: UserRole,
): Promise<{ token: string; userId: string }> {
  const connection = app.get(DataSource);
  const jwtService = app.get(JwtService);
  const email = `e2e-orders-${role}-${Date.now()}-${Math.random()
    .toString(36)
    .slice(2)}@test.local`;

  const insertResult = await connection.getRepository(User).save({
    email,
    name: `E2E Orders ${role}`,
    password: await bcrypt.hash('secret123', BCRYPT_SALT_ROUNDS),
    role,
    address: '1 Test St',
    phone: '555-0100',
    isEmailVerified: true,
  });

  const userId = insertResult.id;

  return {
    token: jwtService.sign({ sub: userId, email, role }),
    userId,
  };
}

async function seedProduct(
  app: INestApplication<App>,
  stock = 10,
): Promise<string> {
  const connection = app.get(DataSource);

  const insertResult = await connection.getRepository(Product).save({
    name: 'Orders E2E Jersey',
    price: 100_000,
    category: 'Set quần áo bóng đá',
    colors: ['blue'],
    primaryColor: 'blue',
    image: '/uploads/orders-e2e.jpg',
    type: ProductType.Set,
    stock,
  });

  return insertResult.id;
}

async function seedDiscountCode(
  app: INestApplication<App>,
  overrides: {
    code: string;
    percent?: number;
    minOrderTotal?: number;
    status?: DiscountCodeStatus;
  },
): Promise<void> {
  const connection = app.get(DataSource);

  await connection.getRepository(DiscountCode).save({
    code: overrides.code,
    percent: overrides.percent ?? 10,
    description: 'E2E discount code',
    minOrderTotal: overrides.minOrderTotal ?? 0,
    status: overrides.status ?? DiscountCodeStatus.Active,
  });
}

interface OrderBody {
  id: string;
  user: unknown;
  hash: string;
  totalAmount: number;
  discount: number;
  discountCode?: string;
  discountPercent?: number;
  paymentMethod?: string;
  isPaid?: boolean;
  name?: string;
  phone?: string;
  address?: string;
  status: string;
}

describe('Orders guest checkout & RBAC (e2e)', () => {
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

  describe('POST /api/orders (create)', () => {
    it('creates a guest order with name + phone and no auth', async () => {
      const productId = await seedProduct(app);

      const response = await request(app.getHttpServer())
        .post('/api/orders')
        .send({
          name: 'Jane Doe',
          phone: '+1-555-0100',
          email: 'jane.doe@example.com',
          address: '1 Test St',
          paymentMethod: 'cash',
          items: [orderItem(productId)],
        })
        .expect(201);

      const body = response.body as OrderBody;
      expect(body.user).toBeFalsy();
      expect(body.hash).toBeTruthy();
      expect(body.name).toBe('Jane Doe');
      expect(body.phone).toBe('+1-555-0100');
      expect(body.address).toBe('1 Test St');
      expect(body.paymentMethod).toBe('cash');
      expect(body.isPaid).toBe(false);
    });

    it('rejects a guest order missing phone', async () => {
      const productId = await seedProduct(app);

      await request(app.getHttpServer())
        .post('/api/orders')
        .send({
          name: 'Jane Doe',
          paymentMethod: 'cash',
          items: [orderItem(productId)],
        })
        .expect(400);
    });

    it('rejects an order missing paymentMethod', async () => {
      const productId = await seedProduct(app);

      await request(app.getHttpServer())
        .post('/api/orders')
        .send({
          name: 'Jane Doe',
          phone: '+1-555-0100',
          items: [orderItem(productId)],
        })
        .expect(400);
    });

    it('rejects an order missing address', async () => {
      const productId = await seedProduct(app);

      await request(app.getHttpServer())
        .post('/api/orders')
        .send({
          name: 'Jane Doe',
          phone: '+1-555-0100',
          paymentMethod: 'cash',
          items: [orderItem(productId)],
        })
        .expect(400);
    });

    it('links a member order to the authenticated user, ignoring no userId field', async () => {
      const productId = await seedProduct(app);
      const { token, userId } = await createAuthToken(app, UserRole.User);

      const response = await request(app.getHttpServer())
        .post('/api/orders')
        .set('Authorization', `Bearer ${token}`)
        .send({
          paymentMethod: 'bank',
          address: '1 Test St',
          items: [orderItem(productId)],
        })
        .expect(201);

      const body = response.body as OrderBody & { user: { id: string } };
      expect(body.user.id).toBe(userId);
    });

    it('two orders created back-to-back have distinct hash values', async () => {
      const productId = await seedProduct(app, 20);

      const first = await request(app.getHttpServer())
        .post('/api/orders')
        .send({
          name: 'Jane Doe',
          phone: '+1-555-0100',
          address: '1 Test St',
          paymentMethod: 'cash',
          items: [orderItem(productId)],
        })
        .expect(201);

      const second = await request(app.getHttpServer())
        .post('/api/orders')
        .send({
          name: 'John Roe',
          phone: '+1-555-0200',
          address: '2 Test Ave',
          paymentMethod: 'cash',
          items: [orderItem(productId)],
        })
        .expect(201);

      const firstBody = first.body as OrderBody;
      const secondBody = second.body as OrderBody;
      expect(firstBody.hash).not.toBe(secondBody.hash);
    });

    it('applies a discount to reduce totalAmount', async () => {
      const productId = await seedProduct(app);

      const response = await request(app.getHttpServer())
        .post('/api/orders')
        .send({
          name: 'Jane Doe',
          phone: '+1-555-0100',
          address: '1 Test St',
          paymentMethod: 'cash',
          discount: 20_000,
          items: [orderItem(productId)],
        })
        .expect(201);

      const body = response.body as OrderBody;
      expect(body.totalAmount).toBe(80_000);
      expect(body.discount).toBe(20_000);
    });

    it('rejects a discount greater than the line-item sum', async () => {
      const productId = await seedProduct(app);

      await request(app.getHttpServer())
        .post('/api/orders')
        .send({
          name: 'Jane Doe',
          phone: '+1-555-0100',
          paymentMethod: 'cash',
          discount: 999_999,
          items: [orderItem(productId)],
        })
        .expect(400);
    });

    it('rejects a status field in the request body (unknown field)', async () => {
      const productId = await seedProduct(app);

      await request(app.getHttpServer())
        .post('/api/orders')
        .send({
          name: 'Jane Doe',
          phone: '+1-555-0100',
          paymentMethod: 'cash',
          status: 'delivered',
          items: [orderItem(productId)],
        })
        .expect(400);
    });

    it('applies a valid qualifying discountCode and reduces totalAmount', async () => {
      const productId = await seedProduct(app);
      const code = `E2ESUMMER${Date.now()}`;
      await seedDiscountCode(app, { code, percent: 10, minOrderTotal: 50_000 });

      const response = await request(app.getHttpServer())
        .post('/api/orders')
        .send({
          name: 'Jane Doe',
          phone: '+1-555-0100',
          address: '1 Test St',
          paymentMethod: 'cash',
          discountCode: code.toLowerCase(),
          items: [orderItem(productId)],
        })
        .expect(201);

      const body = response.body as OrderBody;
      expect(body.totalAmount).toBe(90_000);
      expect(body.discountCode).toBe(code.toUpperCase());
      expect(body.discountPercent).toBe(10);
    });

    it('rejects a discountCode when the order is below minOrderTotal', async () => {
      const productId = await seedProduct(app);
      const code = `E2EMIN${Date.now()}`;
      await seedDiscountCode(app, {
        code,
        percent: 10,
        minOrderTotal: 999_999,
      });

      await request(app.getHttpServer())
        .post('/api/orders')
        .send({
          name: 'Jane Doe',
          phone: '+1-555-0100',
          paymentMethod: 'cash',
          discountCode: code,
          items: [orderItem(productId)],
        })
        .expect(400);
    });

    it('rejects an unknown discountCode', async () => {
      const productId = await seedProduct(app);

      await request(app.getHttpServer())
        .post('/api/orders')
        .send({
          name: 'Jane Doe',
          phone: '+1-555-0100',
          paymentMethod: 'cash',
          discountCode: `E2ENOPE${Date.now()}`,
          items: [orderItem(productId)],
        })
        .expect(400);
    });

    it('rejects an inactive discountCode', async () => {
      const productId = await seedProduct(app);
      const code = `E2EINACTIVE${Date.now()}`;
      await seedDiscountCode(app, {
        code,
        status: DiscountCodeStatus.Inactive,
      });

      await request(app.getHttpServer())
        .post('/api/orders')
        .send({
          name: 'Jane Doe',
          phone: '+1-555-0100',
          paymentMethod: 'cash',
          discountCode: code,
          items: [orderItem(productId)],
        })
        .expect(400);
    });
  });

  describe('GET /api/orders/track/:hash', () => {
    it('returns the order with no auth', async () => {
      const productId = await seedProduct(app);

      const created = await request(app.getHttpServer())
        .post('/api/orders')
        .send({
          name: 'Jane Doe',
          phone: '+1-555-0100',
          address: '1 Test St',
          paymentMethod: 'cash',
          items: [orderItem(productId)],
        })
        .expect(201);

      const { hash } = created.body as OrderBody;

      const tracked = await request(app.getHttpServer())
        .get(`/api/orders/track/${hash}`)
        .expect(200);

      expect((tracked.body as OrderBody).hash).toBe(hash);
    });

    it('returns 404 for an unknown hash', () => {
      return request(app.getHttpServer())
        .get('/api/orders/track/00000000-0000-4000-8000-000000000000')
        .expect(404);
    });
  });

  describe('GET /api/orders and GET /api/orders/:id (auth required)', () => {
    it('rejects list and detail without a JWT', async () => {
      await request(app.getHttpServer()).get('/api/orders').expect(401);
      await request(app.getHttpServer())
        .get('/api/orders/1234567890123456789')
        .expect(401);
    });

    it("member only sees their own orders and gets 404 for another member's order", async () => {
      const productId = await seedProduct(app, 20);
      const memberA = await createAuthToken(app, UserRole.User);
      const memberB = await createAuthToken(app, UserRole.User);

      const orderA = await request(app.getHttpServer())
        .post('/api/orders')
        .set('Authorization', `Bearer ${memberA.token}`)
        .send({
          paymentMethod: 'cash',
          address: '1 Test St',
          items: [orderItem(productId)],
        })
        .expect(201);

      const orderAId = (orderA.body as OrderBody).id;

      const listA = await request(app.getHttpServer())
        .get('/api/orders')
        .set('Authorization', `Bearer ${memberA.token}`)
        .expect(200);

      const listAIds = (listA.body as { data: OrderBody[] }).data.map(
        (o) => o.id,
      );
      expect(listAIds).toContain(orderAId);

      const listB = await request(app.getHttpServer())
        .get('/api/orders')
        .set('Authorization', `Bearer ${memberB.token}`)
        .expect(200);

      const listBIds = (listB.body as { data: OrderBody[] }).data.map(
        (o) => o.id,
      );
      expect(listBIds).not.toContain(orderAId);

      await request(app.getHttpServer())
        .get(`/api/orders/${orderAId}`)
        .set('Authorization', `Bearer ${memberB.token}`)
        .expect(404);
    });

    it('admin sees any order, including guest orders', async () => {
      const productId = await seedProduct(app);
      const admin = await createAuthToken(app, UserRole.Admin);

      const guestOrder = await request(app.getHttpServer())
        .post('/api/orders')
        .send({
          name: 'Jane Doe',
          phone: '+1-555-0100',
          address: '1 Test St',
          paymentMethod: 'cash',
          items: [orderItem(productId)],
        })
        .expect(201);

      const guestOrderId = (guestOrder.body as OrderBody).id;

      await request(app.getHttpServer())
        .get(`/api/orders/${guestOrderId}`)
        .set('Authorization', `Bearer ${admin.token}`)
        .expect(200);
    });
  });

  describe('PATCH /api/orders/:id and DELETE /api/orders/:id (admin only)', () => {
    it('admin can update status, payment method and paid status, and delete', async () => {
      const productId = await seedProduct(app);
      const admin = await createAuthToken(app, UserRole.Admin);

      const created = await request(app.getHttpServer())
        .post('/api/orders')
        .send({
          name: 'Jane Doe',
          phone: '+1-555-0100',
          address: '1 Test St',
          paymentMethod: 'cash',
          items: [orderItem(productId)],
        })
        .expect(201);

      const { id: orderId, hash } = created.body as OrderBody;

      const updated = await request(app.getHttpServer())
        .patch(`/api/orders/${orderId}`)
        .set('Authorization', `Bearer ${admin.token}`)
        .send({ status: 'confirmed', isPaid: true, paymentMethod: 'bank' })
        .expect(200);

      const updatedBody = updated.body as OrderBody;
      expect(updatedBody.status).toBe('confirmed');
      expect(updatedBody.isPaid).toBe(true);
      expect(updatedBody.paymentMethod).toBe('bank');

      await request(app.getHttpServer())
        .delete(`/api/orders/${orderId}`)
        .set('Authorization', `Bearer ${admin.token}`)
        .expect(204);

      await request(app.getHttpServer())
        .get(`/api/orders/track/${hash}`)
        .expect(404);
    });

    it('member cannot update or delete, unauthenticated cannot either', async () => {
      const productId = await seedProduct(app);
      const member = await createAuthToken(app, UserRole.User);

      const created = await request(app.getHttpServer())
        .post('/api/orders')
        .send({
          name: 'Jane Doe',
          phone: '+1-555-0100',
          address: '1 Test St',
          paymentMethod: 'cash',
          items: [orderItem(productId)],
        })
        .expect(201);

      const orderId = (created.body as OrderBody).id;

      await request(app.getHttpServer())
        .patch(`/api/orders/${orderId}`)
        .set('Authorization', `Bearer ${member.token}`)
        .send({ status: 'confirmed' })
        .expect(403);

      await request(app.getHttpServer())
        .delete(`/api/orders/${orderId}`)
        .set('Authorization', `Bearer ${member.token}`)
        .expect(403);

      await request(app.getHttpServer())
        .patch(`/api/orders/${orderId}`)
        .send({ status: 'confirmed' })
        .expect(401);

      await request(app.getHttpServer())
        .delete(`/api/orders/${orderId}`)
        .expect(401);
    });
  });
});
