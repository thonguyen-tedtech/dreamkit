import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
  ServiceUnavailableException,
} from '@nestjs/common';
import { InjectDataSource, InjectRepository } from '@nestjs/typeorm';
import {
  DataSource,
  EntityManager,
  FindOptionsWhere,
  In,
  Repository,
} from 'typeorm';
import { OrderItemFulfillmentStatus } from '../common/enums/order-item-fulfillment-status.enum';
import { OrderStatus } from '../common/enums/order-status.enum';
import { OrderType } from '../common/enums/order-type.enum';
import { ProductDesignMode } from '../common/enums/product-design-mode.enum';
import { UserRole } from '../common/enums/user-role.enum';
import { PaymentMethod } from '../common/enums/payment-method.enum';
import { PushNotificationsService } from '../notifications/push-notifications.service';
import { DiscountCodesService } from '../discount-codes/discount-codes.service';
import {
  BankTransferService,
  type BankTransferInstructions,
} from '../payments/bank-transfer.service';
import { Product } from '../products/entities/product.entity';
import { ProductsService } from '../products/products.service';
import { User } from '../users/entities/user.entity';
import { CreateOrderDto } from './dto/create-order.dto';
import { ImportOrderDto } from './dto/import-order.dto';
import {
  DEFAULT_ORDER_LIMIT,
  DEFAULT_ORDER_PAGE,
  ListOrdersQueryDto,
} from './dto/list-orders-query.dto';
import {
  escapeLike,
  foldVietnamese,
  foldVietnameseSql,
} from './utils/fold-vietnamese.util';
import { PaginatedResult } from '../common/interfaces/paginated-result.interface';
import { toPaginatedResult } from '../common/pagination.util';
import { UpdateOrderDto } from './dto/update-order.dto';
import { Order, OrderItem } from './entities/order.entity';
import { generateOrderHash } from './utils/generate-order-hash.util';

type OrderTimestampField =
  | 'confirmedAt'
  | 'productionCompletedAt'
  | 'printingCompletedAt'
  | 'shippingCompletedAt';

const STATUS_TIMESTAMP_FIELDS: Partial<
  Record<OrderStatus, OrderTimestampField>
> = {
  [OrderStatus.CONFIRMED]: 'confirmedAt',
  [OrderStatus.IN_PRODUCTION]: 'productionCompletedAt',
  [OrderStatus.PRINTING]: 'printingCompletedAt',
  [OrderStatus.SHIPPING]: 'shippingCompletedAt',
};

/** Relations every order response carries (`user`, `items[].product`). */
const ORDER_RELATIONS = { user: true, items: { product: true } } as const;

/**
 * Order as returned by the API. `payment` carries bank-transfer (VietQR)
 * instructions while a bank-transfer order is still unpaid, otherwise null.
 */
export type OrderResponse = Order & {
  payment: BankTransferInstructions | null;
};

type OrderItemInput = Pick<
  OrderItem,
  | 'productId'
  | 'productName'
  | 'color'
  | 'unitPrice'
  | 'isPreOrder'
  | 'fulfillmentStatus'
  | 'customizationDetails'
>;

export interface OrderSummary {
  readonly total: number;
  readonly pending: number;
  /** Sum of totalAmount over orders that are not cancelled. */
  readonly revenue: number;
}

@Injectable()
export class OrdersService {
  constructor(
    @InjectRepository(Order)
    private readonly orderRepository: Repository<Order>,
    @InjectDataSource()
    private readonly dataSource: DataSource,
    private readonly productsService: ProductsService,
    private readonly discountCodesService: DiscountCodesService,
    private readonly bankTransferService: BankTransferService,
    private readonly pushNotifications: PushNotificationsService,
  ) {}

  async create(
    createOrderDto: CreateOrderDto,
    currentUser?: User,
  ): Promise<OrderResponse> {
    if (!currentUser && (!createOrderDto.name || !createOrderDto.phone)) {
      throw new BadRequestException(
        'name and phone are required for a guest order',
      );
    }

    const productDesignMode =
      createOrderDto.productDesignMode ?? ProductDesignMode.Standard;
    const isCustom = productDesignMode === ProductDesignMode.Custom;

    if (isCustom && createOrderDto.customPrice === undefined) {
      throw new BadRequestException(
        'customPrice is required when productDesignMode is Custom',
      );
    }

    if (!isCustom && createOrderDto.customPrice !== undefined) {
      throw new BadRequestException(
        'customPrice must not be provided when productDesignMode is Standard',
      );
    }

    // Prices come from the catalog. Only admins (orders taken by phone/Zalo)
    // may name their own price or knock an amount off.
    if (
      currentUser?.role !== UserRole.Admin &&
      (isCustom || createOrderDto.discount !== undefined)
    ) {
      throw new ForbiddenException(
        'Only admins can create custom-price orders or set a manual discount',
      );
    }

    const touchedProductIds: string[] = [];

    const orderId = await this.dataSource.transaction(async (manager) => {
      const items: OrderItemInput[] = [];
      let lineItemSum = createOrderDto.customPrice ?? 0;

      for (const itemDto of createOrderDto.items) {
        if (isCustom) {
          if (itemDto.productId !== undefined) {
            throw new BadRequestException(
              'productId must not be provided when productDesignMode is Custom',
            );
          }

          items.push({
            productId: null,
            unitPrice: 0,
            isPreOrder: false,
            fulfillmentStatus: OrderItemFulfillmentStatus.Fulfilled,
            customizationDetails: itemDto.customizationDetails,
          });
          continue;
        }

        if (!itemDto.productId) {
          throw new BadRequestException(
            'productId is required when productDesignMode is Standard',
          );
        }

        const product = await this.productsService.findOne(
          itemDto.productId,
          manager,
        );
        if (itemDto.color && !product.colors.includes(itemDto.color)) {
          throw new BadRequestException(
            `Product "${product.name}" does not come in "${itemDto.color}"`,
          );
        }
        const color = itemDto.color ?? null;
        const unitPrice = product.price;
        const totalQuantity = itemDto.customizationDetails.reduce(
          (sum, detail) => sum + detail.quantity,
          0,
        );

        if (product.isPreOrder) {
          items.push({
            productId: product.id,
            productName: product.name,
            color,
            unitPrice,
            isPreOrder: true,
            fulfillmentStatus: OrderItemFulfillmentStatus.Pending,
            customizationDetails: itemDto.customizationDetails,
          });
        } else {
          const decremented = await this.productsService.decrementStock(
            product.id,
            totalQuantity,
            manager,
          );

          if (!decremented) {
            throw new BadRequestException(
              `Insufficient stock for product "${product.name}"`,
            );
          }

          touchedProductIds.push(product.id);
          items.push({
            productId: product.id,
            productName: product.name,
            color,
            unitPrice,
            isPreOrder: false,
            fulfillmentStatus: OrderItemFulfillmentStatus.Fulfilled,
            customizationDetails: itemDto.customizationDetails,
          });
        }

        lineItemSum += unitPrice * totalQuantity;
      }

      let afterPercent = lineItemSum;
      let discountCode: string | undefined;
      let discountPercent: number | undefined;

      if (createOrderDto.discountCode) {
        const resolved = await this.discountCodesService.resolveForCheckout(
          createOrderDto.discountCode,
          lineItemSum,
        );
        discountCode = resolved.code;
        discountPercent = resolved.percent;
        afterPercent = lineItemSum - lineItemSum * (resolved.percent / 100);
      }

      const discount = createOrderDto.discount ?? 0;

      if (discount > afterPercent) {
        throw new BadRequestException(
          'discount cannot exceed the line-item total',
        );
      }

      const phone = createOrderDto.phone ?? currentUser?.phone;

      if (!phone) {
        throw new BadRequestException('phone is required for an order');
      }

      // Pre-orders are paid up front by bank transfer (VietQR), never COD.
      const hasPreOrder = items.some((item) => item.isPreOrder);
      if (hasPreOrder && !this.bankTransferService.isConfigured()) {
        throw new ServiceUnavailableException(
          'Đặt trước tạm thời chưa khả dụng vì chưa cấu hình thanh toán chuyển khoản.',
        );
      }
      const paymentMethod = hasPreOrder
        ? PaymentMethod.Bank
        : createOrderDto.paymentMethod;

      const orderType = createOrderDto.orderType ?? OrderType.Single;
      const status = isCustom ? OrderStatus.IN_PRODUCTION : OrderStatus.PENDING;

      const orderRepository = manager.getRepository(Order);
      const order = orderRepository.create({
        userId: currentUser?.id ?? null,
        items: items.map((item, position) =>
          manager.getRepository(OrderItem).create({ ...item, position }),
        ),
        status,
        orderType,
        productDesignMode,
        confirmedAt: currentUser?.role === UserRole.Admin ? new Date() : null,
        customDesignImages: createOrderDto.customDesignImages ?? [],
        totalAmount: afterPercent - discount,
        discount,
        discountCode,
        discountPercent,
        paymentMethod,
        address: createOrderDto.address,
        name: createOrderDto.name,
        phone: createOrderDto.phone,
        email: createOrderDto.email,
        note: createOrderDto.note,
        hash: generateOrderHash(),
      });

      const saved = await orderRepository.save(order);
      return saved.id;
    });

    if (touchedProductIds.length) {
      await this.productsService.invalidateProductCaches(...touchedProductIds);
    }

    const created = await this.loadOrder(
      { id: orderId },
      `Order with id "${orderId}" not found`,
    );

    // Admins creating orders in the dashboard don't need to be told about them.
    if (currentUser?.role !== UserRole.Admin) {
      void this.pushNotifications.notifyAdmins(describeNewOrder(created));
    }

    return created;
  }

  /**
   * Carries orders over from the old system as they were: same code, status,
   * totals and dates. Stock is left alone and nobody is notified. Orders whose
   * code already exists are skipped, so a re-run imports only what is missing.
   */
  async importOrders(
    dtos: ImportOrderDto[],
  ): Promise<{ imported: string[]; skipped: string[] }> {
    const hashes = dtos.map((dto) => dto.hash);
    if (new Set(hashes).size !== hashes.length) {
      throw new BadRequestException('Order codes must be unique');
    }

    const productIds = [
      ...new Set(
        dtos.flatMap((dto) =>
          dto.items.flatMap((item) => (item.productId ? [item.productId] : [])),
        ),
      ),
    ];

    return this.dataSource.transaction(async (manager) => {
      if (productIds.length) {
        const found = await manager
          .getRepository(Product)
          .find({ select: { id: true }, where: { id: In(productIds) } });
        const known = new Set(found.map((product) => product.id));
        const missing = productIds.filter((id) => !known.has(id));
        if (missing.length) {
          throw new BadRequestException(
            `Unknown product ids: ${missing.join(', ')}`,
          );
        }
      }

      const orderRepository = manager.getRepository(Order);
      const existing = await orderRepository.find({
        select: { hash: true },
        where: { hash: In(hashes) },
      });
      const skipped = new Set(existing.map((order) => order.hash));
      const imported: string[] = [];

      for (const dto of dtos) {
        if (skipped.has(dto.hash)) continue;

        const createdAt = new Date(dto.createdAt);
        const order = orderRepository.create({
          userId: null,
          items: dto.items.map((item, position) =>
            manager.getRepository(OrderItem).create({
              position,
              productId: item.productId ?? null,
              productName: item.productName ?? null,
              color: item.color ?? null,
              unitPrice: item.unitPrice,
              isPreOrder: item.isPreOrder ?? false,
              fulfillmentStatus:
                item.fulfillmentStatus ?? OrderItemFulfillmentStatus.Fulfilled,
              customizationDetails: item.customizationDetails,
              createdAt,
              updatedAt: createdAt,
            }),
          ),
          hash: dto.hash,
          status: dto.status,
          orderType: dto.orderType,
          productDesignMode: dto.productDesignMode,
          customDesignImages: dto.customDesignImages ?? [],
          totalAmount: dto.totalAmount,
          discount: dto.discount ?? 0,
          paymentMethod: dto.paymentMethod,
          isPaid: dto.isPaid,
          name: dto.name ?? null,
          phone: dto.phone ?? null,
          email: dto.email ?? null,
          note: dto.note ?? null,
          address: dto.address,
          trackingNumber: dto.trackingNumber ?? null,
          confirmedAt: toDate(dto.confirmedAt),
          productionCompletedAt: toDate(dto.productionCompletedAt),
          printingCompletedAt: toDate(dto.printingCompletedAt),
          shippingCompletedAt: toDate(dto.shippingCompletedAt),
          createdAt,
          updatedAt: toDate(dto.updatedAt) ?? createdAt,
        });

        await orderRepository.save(order);
        imported.push(dto.hash);
      }

      return { imported, skipped: [...skipped] };
    });
  }

  /**
   * One page of orders, newest first, matching every filter given. Members
   * only ever see their own. Ids are paged first (filters touch only the
   * orders table), then those orders are loaded with their relations.
   */
  async findAll(
    currentUser: User,
    query: ListOrdersQueryDto = {},
  ): Promise<PaginatedResult<OrderResponse>> {
    const page = query.page ?? DEFAULT_ORDER_PAGE;
    const limit = query.limit ?? DEFAULT_ORDER_LIMIT;

    const qb = this.orderRepository
      .createQueryBuilder('o')
      .select('o.id')
      .orderBy('o.createdAt', 'DESC')
      .addOrderBy('o.id', 'DESC')
      .skip((page - 1) * limit)
      .take(limit);

    if (currentUser.role !== UserRole.Admin) {
      qb.andWhere('o.userId = :userId', { userId: currentUser.id });
    }
    if (query.status)
      qb.andWhere('o.status = :status', { status: query.status });
    if (query.isPaid !== undefined) {
      qb.andWhere('o.isPaid = :isPaid', { isPaid: query.isPaid });
    }
    if (query.paymentMethod) {
      qb.andWhere('o.paymentMethod = :paymentMethod', {
        paymentMethod: query.paymentMethod,
      });
    }
    if (query.orderType) {
      qb.andWhere('o.orderType = :orderType', { orderType: query.orderType });
    }
    if (query.from)
      qb.andWhere('o.createdAt >= :from', { from: new Date(query.from) });
    if (query.to) qb.andWhere('o.createdAt <= :to', { to: new Date(query.to) });

    const term = query.q?.trim();
    if (term) {
      const text = `%${escapeLike(foldVietnamese(term))}%`;
      const digits = term.replace(/\D/g, '');
      const matches = [
        `${foldVietnameseSql('o.hash')} LIKE :text`,
        `${foldVietnameseSql("coalesce(o.name, '')")} LIKE :text`,
        `${foldVietnameseSql("coalesce(o.email, '')")} LIKE :text`,
      ];
      if (digits.length >= 3) {
        matches.push(
          `regexp_replace(coalesce(o.phone, ''), '\\D', '', 'g') LIKE :digits`,
        );
      }
      qb.andWhere(`(${matches.join(' OR ')})`, {
        text,
        digits: `%${digits}%`,
      });
    }

    const [rows, total] = await qb.getManyAndCount();
    const ids = rows.map((row) => row.id);
    const orders = ids.length
      ? await this.orderRepository.find({
          where: { id: In(ids) },
          relations: ORDER_RELATIONS,
          order: { createdAt: 'DESC', id: 'DESC', items: { position: 'ASC' } },
        })
      : [];

    return toPaginatedResult(
      await this.presentMany(orders),
      total,
      page,
      limit,
    );
  }

  /** Dashboard figures over every order, so no client needs the full list. */
  async summary(): Promise<OrderSummary> {
    const row = await this.orderRepository
      .createQueryBuilder('o')
      .select('count(*)', 'total')
      .addSelect('count(*) FILTER (WHERE o.status = :pending)', 'pending')
      .addSelect(
        'coalesce(sum(o.totalAmount) FILTER (WHERE o.status <> :cancelled), 0)',
        'revenue',
      )
      .setParameters({
        pending: OrderStatus.PENDING,
        cancelled: OrderStatus.CANCELLED,
      })
      .getRawOne<{ total: string; pending: string; revenue: string }>();

    return {
      total: Number(row?.total ?? 0),
      pending: Number(row?.pending ?? 0),
      revenue: Number(row?.revenue ?? 0),
    };
  }

  async findOne(id: string, currentUser: User): Promise<OrderResponse> {
    const order = await this.findWithRelations({ id });

    if (
      !order ||
      (currentUser.role !== UserRole.Admin && order.userId !== currentUser.id)
    ) {
      throw new NotFoundException(`Order with id "${id}" not found`);
    }

    return (await this.presentMany([order]))[0];
  }

  /**
   * Public tracking by order code. Leaves out the account and email and
   * masks the phone: the code is all a visitor needs to know.
   */
  async findByHash(hash: string): Promise<OrderResponse> {
    const order = await this.loadOrder(
      { hash },
      `Order with hash "${hash}" not found`,
    );
    return Object.assign(order, {
      user: null,
      userId: null,
      email: undefined,
      phone: maskPhone(order.phone),
    });
  }

  async update(
    id: string,
    updateOrderDto: UpdateOrderDto,
  ): Promise<OrderResponse> {
    const existing = await this.orderRepository.findOneBy({ id });

    if (!existing) {
      throw new NotFoundException(`Order with id "${id}" not found`);
    }

    if (
      updateOrderDto.status === OrderStatus.DELIVERED &&
      !updateOrderDto.trackingNumber &&
      !existing.trackingNumber
    ) {
      throw new BadRequestException(
        'trackingNumber is required to mark an order as delivered',
      );
    }

    const timestampField = updateOrderDto.status
      ? STATUS_TIMESTAMP_FIELDS[updateOrderDto.status]
      : undefined;

    await this.orderRepository.update(
      { id },
      timestampField
        ? { ...updateOrderDto, [timestampField]: new Date() }
        : { ...updateOrderDto },
    );

    return this.loadOrder({ id }, `Order with id "${id}" not found`);
  }

  async remove(id: string): Promise<void> {
    const result = await this.orderRepository.delete({ id });

    if (!result.affected) {
      throw new NotFoundException(`Order with id "${id}" not found`);
    }
  }

  private findWithRelations(
    where: FindOptionsWhere<Order>,
    manager?: EntityManager,
  ): Promise<Order | null> {
    const repository = manager
      ? manager.getRepository(Order)
      : this.orderRepository;
    return repository.findOne({
      where,
      relations: ORDER_RELATIONS,
      order: { items: { position: 'ASC' } },
    });
  }

  private async loadOrder(
    where: FindOptionsWhere<Order>,
    notFoundMessage: string,
  ): Promise<OrderResponse> {
    const order = await this.findWithRelations(where);

    if (!order) {
      throw new NotFoundException(notFoundMessage);
    }

    return (await this.presentMany([order]))[0];
  }

  /** Each line's picture: the product image in the picked colour, else the cover. */
  private async presentMany(orders: Order[]): Promise<OrderResponse[]> {
    const productIds = [
      ...new Set(
        orders.flatMap((order) =>
          (order.items ?? []).flatMap((item) =>
            item.productId && item.color ? [item.productId] : [],
          ),
        ),
      ),
    ];
    const imagesByProduct = productIds.length
      ? await this.productsService.findImagesByProducts(productIds)
      : new Map<string, { url: string; color: string }[]>();

    for (const order of orders) {
      for (const item of order.items ?? []) {
        const inColor = item.color
          ? imagesByProduct
              .get(item.productId ?? '')
              ?.find((image) => image.color === item.color)?.url
          : undefined;
        item.image = inColor ?? item.product?.image ?? null;
      }
    }

    return orders.map((order) => this.present(order));
  }

  /** Strips private user fields so an order never leaks them in a response. */
  private present(order: Order): OrderResponse {
    if (order.user) {
      const { emailVerificationExpires, ...user } = order.user;
      void emailVerificationExpires;
      order.user = user;
    } else {
      order.user = null;
    }

    const awaitingTransfer =
      order.paymentMethod === PaymentMethod.Bank &&
      !order.isPaid &&
      order.status !== OrderStatus.CANCELLED;

    return Object.assign(order, {
      payment: awaitingTransfer
        ? this.bankTransferService.instructionsFor(order)
        : null,
    });
  }
}

function toDate(value?: string): Date | null {
  return value ? new Date(value) : null;
}

const VND = new Intl.NumberFormat('vi-VN');

/** Admin push notification for a freshly placed order. */
export function describeNewOrder(order: Order): {
  title: string;
  body: string;
  url: string;
  tag: string;
} {
  const items = order.items ?? [];
  const quantity = items.reduce(
    (sum, item) =>
      sum +
      item.customizationDetails.reduce(
        (count, detail) => count + detail.quantity,
        0,
      ),
    0,
  );
  const tags = [
    items.some((item) => item.isPreOrder) ? 'đặt trước' : null,
    order.productDesignMode === ProductDesignMode.Custom
      ? 'thiết kế riêng'
      : null,
    order.orderType === OrderType.Team ? 'đơn đội' : null,
  ].filter(Boolean);

  return {
    title: `Đơn hàng mới · ${order.hash}`,
    body: [
      order.name ?? 'Khách',
      `${VND.format(order.totalAmount)}đ`,
      `${quantity} sản phẩm${tags.length ? ` (${tags.join(', ')})` : ''}`,
    ].join(' · '),
    url: '/orders/',
    tag: `order-${order.id}`,
  };
}

/** "0901234567" → "090****567". */
export function maskPhone(phone?: string | null): string | undefined {
  if (!phone) return undefined;
  const digits = phone.replace(/\D/g, '');
  if (digits.length < 7) return '*'.repeat(digits.length);
  return `${digits.slice(0, 3)}${'*'.repeat(digits.length - 6)}${digits.slice(-3)}`;
}
