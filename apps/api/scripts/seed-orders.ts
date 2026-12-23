import { In } from 'typeorm';
import AppDataSource from '../src/database/data-source';
import { OrderItemFulfillmentStatus } from '../src/common/enums/order-item-fulfillment-status.enum';
import { OrderStatus } from '../src/common/enums/order-status.enum';
import { OrderType } from '../src/common/enums/order-type.enum';
import { PaymentMethod } from '../src/common/enums/payment-method.enum';
import { ProductDesignMode } from '../src/common/enums/product-design-mode.enum';
import {
  CustomizationDetail,
  Order,
  OrderItem,
} from '../src/orders/entities/order.entity';
import { Product } from '../src/products/entities/product.entity';
import { PRODUCT_SEED_DATA } from './data/products.seed';

/**
 * Test orders covering every order status plus the payment variants
 * (cash / bank, paid / unpaid pre-order, team, custom design, discount).
 *
 * Re-runnable: orders use fixed ids and DK-9xxxx hashes, and are replaced on
 * each run. Requires the products from `pnpm seed:products`. One product is
 * flagged as a pre-order so the pre-order scenarios are realistic.
 *
 * Track any of them on the storefront at /track-order?hash=<hash>.
 */

const DAY = 24 * 60 * 60 * 1000;
const PRE_ORDER_PRODUCT_ID = PRODUCT_SEED_DATA[4].id;

interface Line {
  productId?: string;
  details: CustomizationDetail[];
}

interface Scenario {
  n: number;
  label: string;
  status: OrderStatus;
  paymentMethod: PaymentMethod;
  isPaid: boolean;
  lines: Line[];
  orderType?: OrderType;
  productDesignMode?: ProductDesignMode;
  customPrice?: number;
  customDesignImages?: string[];
  discountCode?: string;
  discountPercent?: number;
  trackingNumber?: string;
  note?: string;
  /** How many days ago the order was placed. */
  daysAgo: number;
}

const size = (s: string, quantity = 1): CustomizationDetail => ({
  size: s,
  quantity,
});

const player = (
  s: string,
  name: string,
  jerseyNumber: string,
): CustomizationDetail => ({ size: s, name, jerseyNumber, quantity: 1 });

const [P1, P2, P3, , , P6, P7] = PRODUCT_SEED_DATA.map((item) => item.id);

const SCENARIOS: Scenario[] = [
  {
    n: 1,
    label: 'Chờ xác nhận · COD',
    status: OrderStatus.PENDING,
    paymentMethod: PaymentMethod.Cash,
    isPaid: false,
    lines: [{ productId: P1, details: [size('M'), size('L')] }],
    daysAgo: 0,
  },
  {
    n: 2,
    label: 'Chờ xác nhận · Đặt trước chưa thanh toán (hiện QR)',
    status: OrderStatus.PENDING,
    paymentMethod: PaymentMethod.Bank,
    isPaid: false,
    lines: [{ productId: PRE_ORDER_PRODUCT_ID, details: [size('M', 2)] }],
    daysAgo: 0,
  },
  {
    n: 3,
    label: 'Đã xác nhận · Đặt trước đã thanh toán',
    status: OrderStatus.CONFIRMED,
    paymentMethod: PaymentMethod.Bank,
    isPaid: true,
    lines: [
      { productId: PRE_ORDER_PRODUCT_ID, details: [size('S'), size('XL')] },
    ],
    daysAgo: 1,
  },
  {
    n: 4,
    label: 'Đã xác nhận · Đơn đội, có mã giảm giá',
    status: OrderStatus.CONFIRMED,
    paymentMethod: PaymentMethod.Cash,
    isPaid: false,
    orderType: OrderType.Team,
    discountCode: 'DOIBONG10',
    discountPercent: 10,
    lines: [
      {
        productId: P2,
        details: [
          player('M', 'TUAN', '7'),
          player('L', 'HUNG', '10'),
          player('L', 'NAM', '9'),
          player('XL', 'KHOA', '1'),
          player('M', 'BAO', '23'),
        ],
      },
    ],
    note: 'Giao giờ hành chính',
    daysAgo: 2,
  },
  {
    n: 5,
    label: 'Đang sản xuất · Thiết kế riêng',
    status: OrderStatus.IN_PRODUCTION,
    paymentMethod: PaymentMethod.Bank,
    isPaid: true,
    orderType: OrderType.Team,
    productDesignMode: ProductDesignMode.Custom,
    customPrice: 3_500_000,
    customDesignImages: ['/images/CAHN.jpg'],
    lines: [
      {
        details: [
          player('M', 'LINH', '4'),
          player('L', 'QUAN', '8'),
          player('L', 'DUC', '11'),
        ],
      },
    ],
    daysAgo: 4,
  },
  {
    n: 6,
    label: 'Đang in & đóng gói · COD',
    status: OrderStatus.PRINTING,
    paymentMethod: PaymentMethod.Cash,
    isPaid: false,
    lines: [
      { productId: P3, details: [player('M', 'MINH', '17')] },
      { productId: P6, details: [size('S')] },
    ],
    daysAgo: 5,
  },
  {
    n: 7,
    label: 'Đang giao · Chuyển khoản đã thanh toán',
    status: OrderStatus.SHIPPING,
    paymentMethod: PaymentMethod.Bank,
    isPaid: true,
    trackingNumber: 'GHN-TEST-0007',
    lines: [{ productId: P7, details: [size('L', 2)] }],
    daysAgo: 7,
  },
  {
    n: 8,
    label: 'Đã giao · COD đã thu tiền',
    status: OrderStatus.DELIVERED,
    paymentMethod: PaymentMethod.Cash,
    isPaid: true,
    trackingNumber: 'GHTK-TEST-0008',
    lines: [{ productId: P1, details: [size('M'), size('S')] }],
    daysAgo: 12,
  },
  {
    n: 9,
    label: 'Đã huỷ · COD',
    status: OrderStatus.CANCELLED,
    paymentMethod: PaymentMethod.Cash,
    isPaid: false,
    lines: [{ productId: P2, details: [size('XL')] }],
    note: 'Khách đổi ý',
    daysAgo: 3,
  },
  {
    n: 10,
    label: 'Đã huỷ · Đặt trước chưa thanh toán (không hiện QR)',
    status: OrderStatus.CANCELLED,
    paymentMethod: PaymentMethod.Bank,
    isPaid: false,
    lines: [{ productId: PRE_ORDER_PRODUCT_ID, details: [size('M')] }],
    daysAgo: 6,
  },
];

/** Statuses in the order an order moves through them. */
const FLOW: OrderStatus[] = [
  OrderStatus.PENDING,
  OrderStatus.CONFIRMED,
  OrderStatus.IN_PRODUCTION,
  OrderStatus.PRINTING,
  OrderStatus.SHIPPING,
  OrderStatus.DELIVERED,
];

const orderId = (n: number) =>
  `00000000-0000-4000-9000-${String(n).padStart(12, '0')}`;
const orderHash = (n: number) => `DK-90000-${String(n).padStart(5, '0')}`;

/** Step timestamps the API would have stamped on the way to `status`. */
function timeline(scenario: Scenario, createdAt: Date) {
  const reached = (status: OrderStatus) =>
    scenario.status !== OrderStatus.CANCELLED &&
    FLOW.indexOf(scenario.status) >= FLOW.indexOf(status);
  const at = (days: number) => new Date(createdAt.getTime() + days * DAY);
  const isCustom = scenario.productDesignMode === ProductDesignMode.Custom;

  return {
    confirmedAt: reached(OrderStatus.CONFIRMED) || isCustom ? at(0.2) : null,
    productionCompletedAt:
      isCustom && reached(OrderStatus.IN_PRODUCTION) ? at(3) : null,
    printingCompletedAt: reached(OrderStatus.PRINTING)
      ? at(isCustom ? 5 : 2)
      : null,
    shippingCompletedAt: reached(OrderStatus.SHIPPING)
      ? at(isCustom ? 7 : 4)
      : null,
  };
}

async function seedOrders() {
  console.log('Connecting to PostgreSQL...');
  await AppDataSource.initialize();

  const products = await AppDataSource.getRepository(Product).findBy({
    id: In(PRODUCT_SEED_DATA.map((item) => item.id)),
  });
  const byId = new Map(products.map((product) => [product.id, product]));
  if (byId.size < 7) {
    throw new Error(
      'Seed products are missing; run `pnpm seed:products` first.',
    );
  }

  await AppDataSource.transaction(async (manager) => {
    await manager
      .getRepository(Product)
      .update({ id: PRE_ORDER_PRODUCT_ID }, { isPreOrder: true });

    const orders = manager.getRepository(Order);
    await orders.delete({ id: In(SCENARIOS.map((s) => orderId(s.n))) });

    for (const scenario of SCENARIOS) {
      const createdAt = new Date(
        Date.now() - scenario.daysAgo * DAY - 3_600_000,
      );

      const items = scenario.lines.map((line, position) => {
        const product = line.productId ? byId.get(line.productId) : undefined;
        const isPreOrder = line.productId === PRE_ORDER_PRODUCT_ID;
        return manager.getRepository(OrderItem).create({
          position,
          productId: product?.id ?? null,
          productName: product?.name ?? null,
          unitPrice: product?.price ?? 0,
          isPreOrder,
          fulfillmentStatus:
            isPreOrder && !scenario.isPaid
              ? OrderItemFulfillmentStatus.Pending
              : OrderItemFulfillmentStatus.Fulfilled,
          customizationDetails: line.details,
        });
      });

      const subtotal =
        (scenario.customPrice ?? 0) +
        items.reduce(
          (sum, item) =>
            sum +
            item.unitPrice *
              item.customizationDetails.reduce((q, d) => q + d.quantity, 0),
          0,
        );
      const total = Math.round(
        subtotal * (1 - (scenario.discountPercent ?? 0) / 100),
      );

      await orders.save(
        orders.create({
          id: orderId(scenario.n),
          hash: orderHash(scenario.n),
          createdAt,
          status: scenario.status,
          orderType: scenario.orderType ?? OrderType.Single,
          productDesignMode:
            scenario.productDesignMode ?? ProductDesignMode.Standard,
          customDesignImages: scenario.customDesignImages ?? [],
          paymentMethod: scenario.paymentMethod,
          isPaid: scenario.isPaid,
          totalAmount: total,
          discount: 0,
          discountCode: scenario.discountCode ?? null,
          discountPercent: scenario.discountPercent ?? null,
          name: `Khách Test ${scenario.n}`,
          phone: `09000000${String(scenario.n).padStart(2, '0')}`,
          email: `test${scenario.n}@example.com`,
          address: `${scenario.n} Đường Thử Nghiệm, Quận Hải Châu, Đà Nẵng`,
          note: scenario.note ?? null,
          trackingNumber: scenario.trackingNumber ?? null,
          ...timeline(scenario, createdAt),
          items,
        }),
      );
    }
  });

  console.table(
    SCENARIOS.map((s) => ({
      hash: orderHash(s.n),
      status: s.status,
      case: s.label,
    })),
  );
  console.log(`Seeded ${SCENARIOS.length} test orders`);
  await AppDataSource.destroy();
}

seedOrders().catch((error: unknown) => {
  console.error('Failed to seed orders', error);
  process.exit(1);
});
