import { ServiceUnavailableException } from '@nestjs/common';
import {
  BadRequestException,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { getDataSourceToken, getRepositoryToken } from '@nestjs/typeorm';
import { EntityManager } from 'typeorm';
import { OrderItemFulfillmentStatus } from '../common/enums/order-item-fulfillment-status.enum';
import { OrderStatus } from '../common/enums/order-status.enum';
import { OrderType } from '../common/enums/order-type.enum';
import { PaymentMethod } from '../common/enums/payment-method.enum';
import { ProductDesignMode } from '../common/enums/product-design-mode.enum';
import { UserRole } from '../common/enums/user-role.enum';
import { DiscountCodesService } from '../discount-codes/discount-codes.service';
import { BankTransferService } from '../payments/bank-transfer.service';
import { PushNotificationsService } from '../notifications/push-notifications.service';
import { Product } from '../products/entities/product.entity';
import { ProductsService } from '../products/products.service';
import { User } from '../users/entities/user.entity';
import { CreateOrderDto } from './dto/create-order.dto';
import { ImportOrderDto } from './dto/import-order.dto';
import { Order } from './entities/order.entity';
import { OrdersService } from './orders.service';

const ORDER_RELATIONS = { user: true, items: { product: true } };

describe('OrdersService', () => {
  let service: OrdersService;

  const product = {
    id: 'product-1',
    name: 'Test Jersey',
    price: 100_000,
    stock: 10,
    colors: ['white', 'blue'],
  };

  const memberUser = {
    id: 'user-1',
    role: UserRole.User,
    phone: '+1-555-0199',
  } as unknown as User;

  const adminUser = {
    id: 'admin-1',
    role: UserRole.Admin,
  } as unknown as User;

  const otherMemberUser = {
    id: 'user-2',
    role: UserRole.User,
  } as unknown as User;

  const preOrderProduct = {
    id: 'preorder-product-1',
    name: 'Pre-order Jersey',
    price: 100_000,
    stock: 0,
    isPreOrder: true,
  };

  const guestDto: CreateOrderDto = {
    name: 'Jane Doe',
    phone: '+1-555-0100',
    address: '1 Test St',
    paymentMethod: PaymentMethod.Cash,
    items: [
      {
        productId: 'product-1',
        customizationDetails: [{ size: 'M', quantity: 2 }],
      },
    ],
  };

  let savedOrder: Record<string, unknown>;

  /** `manager.getRepository(Order).create` — captures the order being built. */
  const mockCreateOrder = jest.fn((doc: Record<string, unknown>) => ({
    ...doc,
  }));
  const mockTxOrderRepository = {
    create: mockCreateOrder,
    save: jest.fn(),
    find: jest.fn(),
  };
  const mockTxProductRepository = { find: jest.fn() };
  const mockTxOrderItemRepository = {
    create: jest.fn((item: Record<string, unknown>) => ({ ...item })),
  };
  const mockManager = {
    getRepository: jest.fn((entity: unknown) =>
      entity === Order
        ? mockTxOrderRepository
        : entity === Product
          ? mockTxProductRepository
          : mockTxOrderItemRepository,
    ),
  } as unknown as EntityManager;
  const mockDataSource = {
    transaction: jest.fn((work: (manager: EntityManager) => Promise<unknown>) =>
      work(mockManager),
    ),
  };

  const mockOrderRepository = {
    find: jest.fn(),
    createQueryBuilder: jest.fn(),
    findOne: jest.fn(),
    findOneBy: jest.fn(),
    update: jest.fn(),
    delete: jest.fn(),
  };

  const mockProductsService = {
    findOne: jest.fn(),
    decrementStock: jest.fn(),
    invalidateProductCaches: jest.fn(),
    findImagesByProducts: jest.fn(),
  };

  const mockDiscountCodesService = {
    resolveForCheckout: jest.fn(),
  };

  const transferInstructions = {
    bankName: 'Vietcombank',
    accountNumber: '0123456789',
    accountName: 'DREAMKIT',
    amount: 300_000,
    transferContent: 'DK 1',
    qrPayload: '000201...',
  };

  const mockPushNotifications = { notifyAdmins: jest.fn() };

  const mockBankTransferService = {
    isConfigured: jest.fn(() => true),
    instructionsFor: jest.fn(() => transferInstructions),
  };

  beforeEach(async () => {
    jest.clearAllMocks();

    savedOrder = { id: 'order-1', hash: 'generated-hash', user: null };
    mockTxOrderRepository.save.mockResolvedValue({ id: 'order-1' });
    mockOrderRepository.findOne.mockImplementation(() =>
      Promise.resolve({ ...savedOrder }),
    );

    mockProductsService.findOne.mockResolvedValue(product);
    mockProductsService.decrementStock.mockResolvedValue(true);
    mockProductsService.invalidateProductCaches.mockResolvedValue(undefined);

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        OrdersService,
        { provide: getRepositoryToken(Order), useValue: mockOrderRepository },
        { provide: getDataSourceToken(), useValue: mockDataSource },
        { provide: ProductsService, useValue: mockProductsService },
        { provide: DiscountCodesService, useValue: mockDiscountCodesService },
        { provide: BankTransferService, useValue: mockBankTransferService },
        { provide: PushNotificationsService, useValue: mockPushNotifications },
      ],
    }).compile();

    service = module.get(OrdersService);
  });

  describe('create', () => {
    it('throws BadRequestException for a guest order missing name', async () => {
      await expect(
        service.create({ ...guestDto, name: undefined }),
      ).rejects.toThrow(BadRequestException);
    });

    it('throws BadRequestException for a guest order missing phone', async () => {
      await expect(
        service.create({ ...guestDto, phone: undefined }),
      ).rejects.toThrow(BadRequestException);
    });

    it('creates a guest order with no currentUser when name and phone are present', async () => {
      await service.create(guestDto);

      expect(mockCreateOrder).toHaveBeenCalledWith(
        expect.objectContaining({ userId: null }),
      );
    });

    it('creates a member order linked to currentUser without requiring guest fields', async () => {
      await service.create(
        {
          items: guestDto.items,
          paymentMethod: guestDto.paymentMethod,
          address: guestDto.address,
        },
        memberUser,
      );

      expect(mockCreateOrder).toHaveBeenCalledWith(
        expect.objectContaining({ userId: memberUser.id }),
      );
    });

    it('sets confirmedAt when the order is created by an admin', async () => {
      let constructedDoc: Record<string, unknown> | undefined;
      mockCreateOrder.mockImplementationOnce((doc: Record<string, unknown>) => {
        constructedDoc = doc;
        return { ...doc };
      });

      await service.create(guestDto, adminUser);

      expect(constructedDoc?.confirmedAt).toBeInstanceOf(Date);
    });

    it('leaves confirmedAt unset for a guest or member order', async () => {
      await service.create(guestDto, memberUser);

      expect(mockCreateOrder).toHaveBeenCalledWith(
        expect.objectContaining({ confirmedAt: null }),
      );
    });

    it('throws BadRequestException when stock is insufficient', async () => {
      mockProductsService.decrementStock.mockResolvedValue(false);

      await expect(service.create(guestDto)).rejects.toThrow(
        BadRequestException,
      );
    });

    it('computes totalAmount as the line-item sum minus discount', async () => {
      await service.create({ ...guestDto, discount: 50_000 }, adminUser);

      expect(mockCreateOrder).toHaveBeenCalledWith(
        expect.objectContaining({ totalAmount: 150_000, discount: 50_000 }),
      );
    });

    it('refuses a manual discount from a guest or member', async () => {
      await expect(
        service.create({ ...guestDto, discount: 50_000 }),
      ).rejects.toThrow(ForbiddenException);
      await expect(
        service.create({ ...guestDto, discount: 50_000 }, memberUser),
      ).rejects.toThrow(ForbiddenException);
      expect(mockCreateOrder).not.toHaveBeenCalled();
    });

    it('refuses a custom-price order from a guest', async () => {
      await expect(
        service.create({
          ...guestDto,
          items: [{ customizationDetails: [{ size: 'M', quantity: 1 }] }],
          productDesignMode: ProductDesignMode.Custom,
          customDesignImages: ['https://cdn.example.com/design.webp'],
          customPrice: 1,
        }),
      ).rejects.toThrow(ForbiddenException);
      expect(mockCreateOrder).not.toHaveBeenCalled();
    });

    it('gives each order a random DK-#####-##### code', async () => {
      await service.create(guestDto);
      await service.create(guestDto);

      const hashes = mockCreateOrder.mock.calls.map(
        ([input]) => (input as { hash: string }).hash,
      );
      expect(hashes[0]).toMatch(/^DK-\d{5}-\d{5}$/);
      expect(hashes[0]).not.toBe(hashes[1]);
    });

    it('defaults discount to 0 when not supplied', async () => {
      await service.create(guestDto);

      expect(mockCreateOrder).toHaveBeenCalledWith(
        expect.objectContaining({ totalAmount: 200_000, discount: 0 }),
      );
    });

    it('throws BadRequestException when discount exceeds the line-item sum', async () => {
      await expect(
        service.create({ ...guestDto, discount: 999_999 }, adminUser),
      ).rejects.toThrow(BadRequestException);
    });

    it('returns the populated saved order', async () => {
      const result = await service.create(guestDto);

      expect(result).toEqual({ ...savedOrder, payment: null });
    });

    it('generates a server-side DK-#####-##### hash (never caller-supplied)', async () => {
      let constructedDoc: Record<string, unknown> | undefined;
      mockCreateOrder.mockImplementationOnce((doc: Record<string, unknown>) => {
        constructedDoc = doc;
        return { ...doc };
      });

      await service.create(guestDto);

      expect(constructedDoc?.hash).toEqual(
        expect.stringMatching(/^DK-\d{5}-\d{5}$/),
      );
    });

    it('applies a valid discountCode percent-off before computing totalAmount', async () => {
      mockDiscountCodesService.resolveForCheckout.mockResolvedValue({
        code: 'SUMMER10',
        percent: 10,
      });

      await service.create({ ...guestDto, discountCode: 'summer10' });

      expect(mockDiscountCodesService.resolveForCheckout).toHaveBeenCalledWith(
        'summer10',
        200_000,
      );
      expect(mockCreateOrder).toHaveBeenCalledWith(
        expect.objectContaining({
          totalAmount: 180_000,
          discountCode: 'SUMMER10',
          discountPercent: 10,
        }),
      );
    });

    it('applies discountCode percent-off before the flat discount', async () => {
      mockDiscountCodesService.resolveForCheckout.mockResolvedValue({
        code: 'SUMMER10',
        percent: 10,
      });

      await service.create(
        {
          ...guestDto,
          discountCode: 'summer10',
          discount: 20_000,
        },
        adminUser,
      );

      // lineItemSum 200_000 -> afterPercent 180_000 -> totalAmount 160_000
      expect(mockCreateOrder).toHaveBeenCalledWith(
        expect.objectContaining({ totalAmount: 160_000 }),
      );
    });

    it('propagates BadRequestException when the discount code is invalid', async () => {
      mockDiscountCodesService.resolveForCheckout.mockRejectedValue(
        new BadRequestException('Discount code "NOPE" is not valid'),
      );

      await expect(
        service.create({ ...guestDto, discountCode: 'NOPE' }),
      ).rejects.toThrow(BadRequestException);
    });

    it('does not call resolveForCheckout when no discountCode is supplied', async () => {
      await service.create(guestDto);

      expect(
        mockDiscountCodesService.resolveForCheckout,
      ).not.toHaveBeenCalled();
    });

    it('persists the submitted address on the created order', async () => {
      await service.create(guestDto);

      expect(mockCreateOrder).toHaveBeenCalledWith(
        expect.objectContaining({ address: '1 Test St' }),
      );
    });

    it('persists customizationDetails (name, jerseyNumber, size, quantity) on an order item', async () => {
      let constructedDoc: Record<string, unknown> | undefined;
      mockCreateOrder.mockImplementationOnce((doc: Record<string, unknown>) => {
        constructedDoc = doc;
        return { ...doc };
      });

      await service.create({
        ...guestDto,
        items: [
          {
            productId: 'product-1',
            customizationDetails: [
              { size: 'M', quantity: 1, name: 'RONALDO', jerseyNumber: '7' },
              { size: 'L', quantity: 1 },
            ],
          },
        ],
      });

      expect(constructedDoc?.items).toEqual([
        expect.objectContaining({
          customizationDetails: [
            { size: 'M', quantity: 1, name: 'RONALDO', jerseyNumber: '7' },
            { size: 'L', quantity: 1 },
          ],
        }),
      ]);
    });

    it('snapshots the product name onto the item as productName', async () => {
      let constructedDoc: Record<string, unknown> | undefined;
      mockCreateOrder.mockImplementationOnce((doc: Record<string, unknown>) => {
        constructedDoc = doc;
        return { ...doc };
      });

      await service.create(guestDto);

      expect(constructedDoc?.items).toEqual([
        expect.objectContaining({ productName: 'Test Jersey' }),
      ]);
    });

    it('sums customizationDetails quantities for stock checks and totalAmount', async () => {
      await service.create({
        ...guestDto,
        items: [
          {
            productId: 'product-1',
            customizationDetails: [
              { size: 'M', quantity: 2 },
              { size: 'L', quantity: 3 },
            ],
          },
        ],
      });

      expect(mockProductsService.decrementStock).toHaveBeenCalledWith(
        'product-1',
        5,
        mockManager,
      );
      expect(mockCreateOrder).toHaveBeenCalledWith(
        expect.objectContaining({ totalAmount: 500_000 }),
      );
    });

    it.each([
      ['zero stock', 0],
      ['stock below the requested quantity', 1],
      ['stock equal to the requested quantity', 3],
      ['stock above the requested quantity', 10],
    ])(
      'ignores stock entirely for a pre-order product (%s) and marks the full quantity pending',
      async (_label, stock) => {
        mockProductsService.findOne.mockResolvedValue({
          ...preOrderProduct,
          stock,
        });
        let constructedDoc: Record<string, unknown> | undefined;
        mockCreateOrder.mockImplementationOnce(
          (doc: Record<string, unknown>) => {
            constructedDoc = doc;
            return { ...doc };
          },
        );

        await expect(
          service.create({
            ...guestDto,
            items: [
              {
                productId: preOrderProduct.id,
                customizationDetails: [{ size: 'M', quantity: 3 }],
              },
            ],
          }),
        ).resolves.toBeDefined();

        expect(mockProductsService.decrementStock).not.toHaveBeenCalled();
        expect(constructedDoc?.items).toEqual([
          expect.objectContaining({
            customizationDetails: [{ size: 'M', quantity: 3 }],
            isPreOrder: true,
            fulfillmentStatus: OrderItemFulfillmentStatus.Pending,
          }),
        ]);
      },
    );

    describe('pre-order payment', () => {
      const preOrderDto = {
        ...guestDto,
        paymentMethod: PaymentMethod.Cash,
        items: [
          {
            productId: preOrderProduct.id,
            customizationDetails: [{ size: 'M', quantity: 3 }],
          },
        ],
      };

      beforeEach(() => {
        mockProductsService.findOne.mockResolvedValue(preOrderProduct);
      });

      it('forces bank transfer even when the client asks for cash', async () => {
        await service.create(preOrderDto);

        expect(mockCreateOrder).toHaveBeenCalledWith(
          expect.objectContaining({ paymentMethod: PaymentMethod.Bank }),
        );
      });

      it('rejects pre-orders with 503 when bank transfer is not configured', async () => {
        mockBankTransferService.isConfigured.mockReturnValueOnce(false);

        await expect(service.create(preOrderDto)).rejects.toBeInstanceOf(
          ServiceUnavailableException,
        );
        expect(mockTxOrderRepository.save).not.toHaveBeenCalled();
      });

      it('keeps the requested payment method for in-stock orders', async () => {
        mockProductsService.findOne.mockResolvedValue(product);

        await service.create(guestDto);

        expect(mockCreateOrder).toHaveBeenCalledWith(
          expect.objectContaining({ paymentMethod: PaymentMethod.Cash }),
        );
      });
    });

    it('defaults orderType to Single and productDesignMode to Standard, with status Pending', async () => {
      await service.create(guestDto);

      expect(mockCreateOrder).toHaveBeenCalledWith(
        expect.objectContaining({
          orderType: OrderType.Single,
          productDesignMode: ProductDesignMode.Standard,
          status: OrderStatus.PENDING,
        }),
      );
    });

    it('accepts orderType Team independently of productDesignMode', async () => {
      await service.create({ ...guestDto, orderType: OrderType.Team });

      expect(mockCreateOrder).toHaveBeenCalledWith(
        expect.objectContaining({
          orderType: OrderType.Team,
          productDesignMode: ProductDesignMode.Standard,
          status: OrderStatus.PENDING,
        }),
      );
    });

    it('sets status to In Production for a Custom productDesignMode order', async () => {
      await service.create(
        {
          ...guestDto,
          items: [{ customizationDetails: [{ size: 'M', quantity: 2 }] }],
          productDesignMode: ProductDesignMode.Custom,
          customDesignImages: ['https://cdn.example.com/design.webp'],
          customPrice: 1_500_000,
        },
        adminUser,
      );

      expect(mockCreateOrder).toHaveBeenCalledWith(
        expect.objectContaining({
          productDesignMode: ProductDesignMode.Custom,
          status: OrderStatus.IN_PRODUCTION,
          customDesignImages: ['https://cdn.example.com/design.webp'],
        }),
      );
    });

    it('stores Custom items without a product and skips product lookup and stock changes', async () => {
      await service.create(
        {
          ...guestDto,
          items: [{ customizationDetails: [{ size: 'L', quantity: 3 }] }],
          productDesignMode: ProductDesignMode.Custom,
          customDesignImages: ['https://cdn.example.com/design.webp'],
          customPrice: 1_500_000,
        },
        adminUser,
      );

      expect(mockProductsService.findOne).not.toHaveBeenCalled();
      expect(mockProductsService.decrementStock).not.toHaveBeenCalled();
      expect(mockCreateOrder).toHaveBeenCalledWith(
        expect.objectContaining({
          items: [
            {
              productId: null,
              position: 0,
              unitPrice: 0,
              isPreOrder: false,
              fulfillmentStatus: OrderItemFulfillmentStatus.Fulfilled,
              customizationDetails: [{ size: 'L', quantity: 3 }],
            },
          ],
        }),
      );
    });

    it('rejects a Custom order whose items include a productId', async () => {
      await expect(
        service.create(
          {
            ...guestDto,
            productDesignMode: ProductDesignMode.Custom,
            customDesignImages: ['https://cdn.example.com/design.webp'],
            customPrice: 1_500_000,
          },
          adminUser,
        ),
      ).rejects.toThrow(BadRequestException);
      expect(mockCreateOrder).not.toHaveBeenCalled();
    });

    it('uses customPrice as the order total for a Custom order', async () => {
      await service.create(
        {
          ...guestDto,
          items: [{ customizationDetails: [{ size: 'M', quantity: 5 }] }],
          productDesignMode: ProductDesignMode.Custom,
          customDesignImages: ['https://cdn.example.com/design.webp'],
          customPrice: 1_500_000,
          discount: 100_000,
        },
        adminUser,
      );

      expect(mockCreateOrder).toHaveBeenCalledWith(
        expect.objectContaining({ totalAmount: 1_400_000, discount: 100_000 }),
      );
    });

    it('rejects a Custom order without customPrice', async () => {
      await expect(
        service.create({
          ...guestDto,
          items: [{ customizationDetails: [{ size: 'M', quantity: 1 }] }],
          productDesignMode: ProductDesignMode.Custom,
          customDesignImages: ['https://cdn.example.com/design.webp'],
        }),
      ).rejects.toThrow(BadRequestException);
      expect(mockCreateOrder).not.toHaveBeenCalled();
    });

    it('rejects a Standard order that supplies customPrice', async () => {
      await expect(
        service.create({ ...guestDto, customPrice: 1_000 }),
      ).rejects.toThrow(BadRequestException);
      expect(mockCreateOrder).not.toHaveBeenCalled();
    });

    it('rejects a Standard order item without a productId', async () => {
      await expect(
        service.create({
          ...guestDto,
          items: [{ customizationDetails: [{ size: 'M', quantity: 1 }] }],
        }),
      ).rejects.toThrow(BadRequestException);
      expect(mockCreateOrder).not.toHaveBeenCalled();
    });

    it('defaults customDesignImages to an empty array when not supplied', async () => {
      await service.create(guestDto);

      expect(mockCreateOrder).toHaveBeenCalledWith(
        expect.objectContaining({ customDesignImages: [] }),
      );
    });

    it('computes totalAmount from the full requested quantity for a pre-order item regardless of stock', async () => {
      mockProductsService.findOne.mockResolvedValue({
        ...preOrderProduct,
        stock: 0,
      });

      await service.create({
        ...guestDto,
        items: [
          {
            productId: preOrderProduct.id,
            customizationDetails: [{ size: 'M', quantity: 3 }],
          },
        ],
      });

      expect(mockCreateOrder).toHaveBeenCalledWith(
        expect.objectContaining({ totalAmount: 300_000 }),
      );
    });

    it('creates the order inside a transaction and links items in order', async () => {
      await service.create({
        ...guestDto,
        items: [
          {
            productId: 'product-1',
            customizationDetails: [{ size: 'M', quantity: 1 }],
          },
          {
            productId: 'product-1',
            customizationDetails: [{ size: 'L', quantity: 1 }],
          },
        ],
      });

      expect(mockDataSource.transaction).toHaveBeenCalledTimes(1);
      expect(mockProductsService.findOne).toHaveBeenCalledWith(
        'product-1',
        mockManager,
      );
      expect(mockCreateOrder.mock.calls[0][0].items).toEqual([
        expect.objectContaining({ position: 0, productId: 'product-1' }),
        expect.objectContaining({ position: 1, productId: 'product-1' }),
      ]);
      expect(mockTxOrderRepository.save).toHaveBeenCalled();
    });

    it('invalidates product caches after stock was decremented', async () => {
      await service.create(guestDto);

      expect(mockProductsService.invalidateProductCaches).toHaveBeenCalledWith(
        'product-1',
      );
    });

    it('does not invalidate product caches when the order fails', async () => {
      mockProductsService.decrementStock.mockResolvedValue(false);

      await expect(service.create(guestDto)).rejects.toThrow(
        'Insufficient stock for product "Test Jersey"',
      );
      expect(mockTxOrderRepository.save).not.toHaveBeenCalled();
      expect(
        mockProductsService.invalidateProductCaches,
      ).not.toHaveBeenCalled();
    });

    it('reloads the saved order with user and product relations', async () => {
      await service.create(guestDto);

      expect(mockOrderRepository.findOne).toHaveBeenCalledWith({
        where: { id: 'order-1' },
        relations: ORDER_RELATIONS,
        order: { items: { position: 'ASC' } },
      });
    });
  });

  describe('line colour and picture', () => {
    it('stores the picked colour on the line', async () => {
      await service.create({
        ...guestDto,
        items: [{ ...guestDto.items[0], color: 'blue' }],
      });

      expect(mockTxOrderItemRepository.create).toHaveBeenCalledWith(
        expect.objectContaining({ productId: 'product-1', color: 'blue' }),
      );
    });

    it('rejects a colour the product does not come in', async () => {
      await expect(
        service.create({
          ...guestDto,
          items: [{ ...guestDto.items[0], color: 'pink' }],
        }),
      ).rejects.toBeInstanceOf(BadRequestException);
      expect(mockProductsService.decrementStock).not.toHaveBeenCalled();
    });

    it('shows the product image in the picked colour, else the cover', async () => {
      mockProductsService.findImagesByProducts.mockResolvedValue(
        new Map([
          [
            'product-1',
            [
              { url: 'white.webp', color: 'white' },
              { url: 'blue.webp', color: 'blue' },
            ],
          ],
        ]),
      );
      mockOrderRepository.find.mockResolvedValue([
        {
          id: 'order-1',
          user: null,
          items: [
            {
              productId: 'product-1',
              color: 'blue',
              product: { image: 'cover.webp' },
            },
            {
              productId: 'product-1',
              color: 'red',
              product: { image: 'cover.webp' },
            },
            {
              productId: 'product-1',
              color: null,
              product: { image: 'cover.webp' },
            },
            { productId: null, color: null, product: null },
          ],
        },
      ]);

      mockOrderRepository.createQueryBuilder.mockReturnValue({
        select: jest.fn().mockReturnThis(),
        orderBy: jest.fn().mockReturnThis(),
        addOrderBy: jest.fn().mockReturnThis(),
        skip: jest.fn().mockReturnThis(),
        take: jest.fn().mockReturnThis(),
        andWhere: jest.fn().mockReturnThis(),
        getManyAndCount: jest.fn().mockResolvedValue([[{ id: 'order-1' }], 1]),
      });

      const {
        data: [order],
      } = await service.findAll(adminUser);

      expect(order.items.map((item) => item.image)).toEqual([
        'blue.webp',
        'cover.webp',
        'cover.webp',
        null,
      ]);
      expect(mockProductsService.findImagesByProducts).toHaveBeenCalledWith([
        'product-1',
      ]);
    });
  });

  describe('summary', () => {
    it('counts orders and sums revenue without cancelled orders', async () => {
      const qb: Record<string, jest.Mock> = {};
      for (const method of ['select', 'addSelect', 'setParameters']) {
        qb[method] = jest.fn(() => qb);
      }
      qb.getRawOne = jest.fn(() =>
        Promise.resolve({ total: '31', pending: '4', revenue: '16745000' }),
      );
      mockOrderRepository.createQueryBuilder.mockReturnValue(qb);

      await expect(service.summary()).resolves.toEqual({
        total: 31,
        pending: 4,
        revenue: 16745000,
      });
      expect(qb.setParameters).toHaveBeenCalledWith({
        pending: OrderStatus.PENDING,
        cancelled: OrderStatus.CANCELLED,
      });
    });
  });

  describe('findAll', () => {
    /** Fake query builder: records every filter and returns the given ids. */
    function mockIdQuery(ids: string[], total = ids.length) {
      const calls: { where: string[]; params: Record<string, unknown> } = {
        where: [],
        params: {},
      };
      const qb: Record<string, jest.Mock> = {};
      for (const method of [
        'select',
        'orderBy',
        'addOrderBy',
        'skip',
        'take',
      ]) {
        qb[method] = jest.fn(() => qb);
      }
      qb.andWhere = jest.fn(
        (sql: string, params: Record<string, unknown> = {}) => {
          calls.where.push(sql);
          Object.assign(calls.params, params);
          return qb;
        },
      );
      qb.getManyAndCount = jest.fn(() =>
        Promise.resolve([ids.map((id) => ({ id })), total]),
      );
      mockOrderRepository.createQueryBuilder.mockReturnValue(qb);
      return { qb, calls };
    }

    it("returns one page of an admin's orders with metadata", async () => {
      const { qb, calls } = mockIdQuery(['order-1'], 21);
      mockOrderRepository.find.mockResolvedValue([{ ...savedOrder }]);

      const result = await service.findAll(adminUser, { page: 2, limit: 10 });

      expect(qb.skip).toHaveBeenCalledWith(10);
      expect(qb.take).toHaveBeenCalledWith(10);
      expect(calls.where).toEqual([]);
      expect(mockOrderRepository.find).toHaveBeenCalledWith(
        expect.objectContaining({ relations: ORDER_RELATIONS }),
      );
      expect(result.meta).toEqual({
        page: 2,
        limit: 10,
        total: 21,
        totalPages: 3,
      });
      expect(result.data).toHaveLength(1);
    });

    it('filters to own orders for a member', async () => {
      const { calls } = mockIdQuery([]);

      const result = await service.findAll(memberUser);

      expect(calls.where).toEqual(['o.userId = :userId']);
      expect(calls.params).toEqual({ userId: memberUser.id });
      expect(mockOrderRepository.find).not.toHaveBeenCalled();
      expect(result).toEqual({
        data: [],
        meta: { page: 1, limit: 20, total: 0, totalPages: 0 },
      });
    });

    it('applies every filter, matching text without accents and phone by digits', async () => {
      const { calls } = mockIdQuery([]);

      await service.findAll(adminUser, {
        q: ' Nguyễn 090 ',
        status: OrderStatus.PENDING,
        isPaid: false,
        paymentMethod: PaymentMethod.Bank,
        orderType: OrderType.Team,
        from: '2026-08-01T00:00:00.000Z',
        to: '2026-08-31T23:59:59.999Z',
      });

      expect(calls.where.slice(0, 6)).toEqual([
        'o.status = :status',
        'o.isPaid = :isPaid',
        'o.paymentMethod = :paymentMethod',
        'o.orderType = :orderType',
        'o.createdAt >= :from',
        'o.createdAt <= :to',
      ]);
      expect(calls.where[6]).toContain('LIKE :text');
      expect(calls.where[6]).toContain('LIKE :digits');
      expect(calls.params).toMatchObject({
        status: OrderStatus.PENDING,
        isPaid: false,
        text: '%nguyen 090%',
        digits: '%090%',
        from: new Date('2026-08-01T00:00:00.000Z'),
      });
    });

    it('treats LIKE wildcards in the search literally and skips the phone match under 3 digits', async () => {
      const { calls } = mockIdQuery([]);

      await service.findAll(adminUser, { q: 'a%_b 12' });

      expect(calls.params.text).toBe('%a\\%\\_b 12%');
      expect(calls.where[0]).not.toContain(':digits');
    });

    it('strips private fields from the populated user', async () => {
      mockIdQuery(['order-1']);
      mockOrderRepository.find.mockResolvedValue([
        {
          id: 'order-1',
          user: {
            id: 'user-1',
            email: 'a@b.c',
            emailVerificationExpires: new Date(),
          },
        },
      ]);

      const {
        data: [order],
      } = await service.findAll(adminUser);

      expect(order.user).toEqual({ id: 'user-1', email: 'a@b.c' });
    });
  });

  describe('findOne', () => {
    it('returns the order for its owner', async () => {
      const order = { id: 'order-1', userId: memberUser.id, user: null };
      mockOrderRepository.findOne.mockResolvedValue(order);

      const result = await service.findOne('order-1', memberUser);

      expect(mockOrderRepository.findOne).toHaveBeenCalledWith(
        expect.objectContaining({ where: { id: 'order-1' } }),
      );
      expect(result).toEqual(order);
    });

    it('returns any order for an admin', async () => {
      const order = { id: 'order-1', userId: memberUser.id, user: null };
      mockOrderRepository.findOne.mockResolvedValue(order);

      const result = await service.findOne('order-1', adminUser);

      expect(result).toEqual(order);
    });

    it('throws NotFoundException when a non-owner member requests the order', async () => {
      mockOrderRepository.findOne.mockResolvedValue({
        id: 'order-1',
        userId: memberUser.id,
      });

      await expect(service.findOne('order-1', otherMemberUser)).rejects.toThrow(
        NotFoundException,
      );
    });

    it('throws NotFoundException when the id does not exist', async () => {
      mockOrderRepository.findOne.mockResolvedValue(null);

      await expect(service.findOne('missing', adminUser)).rejects.toThrow(
        NotFoundException,
      );
    });
  });

  describe('findByHash', () => {
    it('returns the order matching the hash', async () => {
      const order = { id: 'order-1', hash: 'abc-123', user: null };
      mockOrderRepository.findOne.mockResolvedValue(order);

      const result = await service.findByHash('abc-123');

      expect(mockOrderRepository.findOne).toHaveBeenCalledWith(
        expect.objectContaining({ where: { hash: 'abc-123' } }),
      );
      expect(result).toMatchObject({ id: 'order-1', hash: 'abc-123' });
    });

    it('hides the account and email and masks the phone', async () => {
      mockOrderRepository.findOne.mockResolvedValue({
        id: 'order-1',
        hash: 'abc-123',
        userId: 'user-1',
        user: { id: 'user-1', email: 'member@example.com' },
        email: 'member@example.com',
        phone: '0901234567',
        name: 'Jane',
      });

      const result = await service.findByHash('abc-123');

      expect(result.user).toBeNull();
      expect(result.userId).toBeNull();
      expect(result.email).toBeUndefined();
      expect(result.phone).toBe('090****567');
      expect(result.name).toBe('Jane');
    });

    it('throws NotFoundException when no order matches the hash', async () => {
      mockOrderRepository.findOne.mockResolvedValue(null);

      await expect(service.findByHash('unknown')).rejects.toThrow(
        NotFoundException,
      );
    });
  });

  describe('update', () => {
    beforeEach(() => {
      mockOrderRepository.findOneBy.mockResolvedValue({
        id: 'order-1',
        trackingNumber: null,
      });
      mockOrderRepository.update.mockResolvedValue({ affected: 1 });
    });

    it('throws NotFoundException when order id does not exist', async () => {
      mockOrderRepository.findOneBy.mockResolvedValue(null);

      await expect(
        service.update('order-1', { status: undefined }),
      ).rejects.toThrow(NotFoundException);
      expect(mockOrderRepository.update).not.toHaveBeenCalled();
    });

    it('updates order status when id exists', async () => {
      const order = { id: 'order-1', status: 'confirmed', user: null };
      mockOrderRepository.findOne.mockResolvedValue(order);

      const result = await service.update('order-1', {
        status: OrderStatus.CONFIRMED,
      });

      expect(result).toEqual(order);
    });

    it('sets confirmedAt when status is updated to Confirmed', async () => {
      await service.update('order-1', { status: OrderStatus.CONFIRMED });

      const [, update] = mockOrderRepository.update.mock.calls[0] as [
        unknown,
        { status: OrderStatus; confirmedAt: unknown },
      ];
      expect(update.status).toEqual(OrderStatus.CONFIRMED);
      expect(update.confirmedAt).toBeInstanceOf(Date);
    });

    it('does not set confirmedAt for a non-Confirmed status update', async () => {
      await service.update('order-1', { isPaid: true });

      expect(mockOrderRepository.update).toHaveBeenCalledWith(
        { id: 'order-1' },
        { isPaid: true },
      );
    });

    it.each([
      [OrderStatus.IN_PRODUCTION, 'productionCompletedAt'],
      [OrderStatus.PRINTING, 'printingCompletedAt'],
      [OrderStatus.SHIPPING, 'shippingCompletedAt'],
    ])(
      'when status is updated to %s, sets %s',
      async (status, timestampField) => {
        await service.update('order-1', { status });

        const [, update] = mockOrderRepository.update.mock.calls[0] as [
          unknown,
          Record<string, unknown>,
        ];
        expect(update.status).toEqual(status);
        expect(update[timestampField]).toBeInstanceOf(Date);
      },
    );

    it('throws BadRequestException when marking Delivered without a tracking number', async () => {
      await expect(
        service.update('order-1', { status: OrderStatus.DELIVERED }),
      ).rejects.toThrow(BadRequestException);

      expect(mockOrderRepository.update).not.toHaveBeenCalled();
    });

    it('allows marking Delivered when trackingNumber is supplied in the update', async () => {
      const order = {
        id: 'order-1',
        status: 'delivered',
        trackingNumber: 'VN123',
        user: null,
      };
      mockOrderRepository.findOne.mockResolvedValue(order);

      const result = await service.update('order-1', {
        status: OrderStatus.DELIVERED,
        trackingNumber: 'VN123',
      });

      expect(result).toEqual(order);
    });

    it('allows marking Delivered when trackingNumber already exists on the order', async () => {
      mockOrderRepository.findOneBy.mockResolvedValue({
        id: 'order-1',
        trackingNumber: 'VN123',
      });
      const order = {
        id: 'order-1',
        status: 'delivered',
        trackingNumber: 'VN123',
        user: null,
      };
      mockOrderRepository.findOne.mockResolvedValue(order);

      const result = await service.update('order-1', {
        status: OrderStatus.DELIVERED,
      });

      expect(result).toEqual(order);
    });
  });

  describe('remove', () => {
    it('throws NotFoundException when order id does not exist', async () => {
      mockOrderRepository.delete.mockResolvedValue({ affected: 0 });

      await expect(service.remove('order-1')).rejects.toThrow(
        NotFoundException,
      );
    });

    it('removes the order when id exists', async () => {
      mockOrderRepository.delete.mockResolvedValue({ affected: 1 });

      await expect(service.remove('order-1')).resolves.toBeUndefined();
      expect(mockOrderRepository.delete).toHaveBeenCalledWith({
        id: 'order-1',
      });
    });
  });

  describe('payment instructions', () => {
    it.each([
      [
        {
          paymentMethod: PaymentMethod.Bank,
          isPaid: false,
          status: OrderStatus.PENDING,
        },
        true,
      ],
      [
        {
          paymentMethod: PaymentMethod.Bank,
          isPaid: true,
          status: OrderStatus.PENDING,
        },
        false,
      ],
      [
        {
          paymentMethod: PaymentMethod.Cash,
          isPaid: false,
          status: OrderStatus.PENDING,
        },
        false,
      ],
      [
        {
          paymentMethod: PaymentMethod.Bank,
          isPaid: false,
          status: OrderStatus.CANCELLED,
        },
        false,
      ],
    ])(
      'order %o carries payment instructions: %s',
      async (fields, expected) => {
        savedOrder = { ...savedOrder, ...fields };

        const order = await service.findByHash('generated-hash');

        expect(order.payment).toEqual(expected ? transferInstructions : null);
      },
    );
  });

  describe('admin notifications', () => {
    it('notifies admins about a guest order', async () => {
      savedOrder = {
        ...savedOrder,
        name: 'Jane',
        totalAmount: 420000,
        items: [{ isPreOrder: true, customizationDetails: [{ quantity: 2 }] }],
      };

      await service.create(guestDto);

      expect(mockPushNotifications.notifyAdmins).toHaveBeenCalledWith(
        expect.objectContaining({
          title: 'Đơn hàng mới · generated-hash',
          url: '/orders/',
          body: expect.stringContaining('2 sản phẩm (đặt trước)') as string,
        }),
      );
    });

    it('does not notify for orders an admin creates', async () => {
      await service.create(guestDto, adminUser);

      expect(mockPushNotifications.notifyAdmins).not.toHaveBeenCalled();
    });
  });

  describe('importOrders', () => {
    const legacy: ImportOrderDto = {
      hash: 'DK-21309-88592',
      status: OrderStatus.DELIVERED,
      orderType: OrderType.Single,
      productDesignMode: ProductDesignMode.Standard,
      totalAmount: 240_000,
      paymentMethod: PaymentMethod.Bank,
      isPaid: false,
      name: 'Old Customer',
      phone: '0383621309',
      address: 'Bắc Ninh',
      trackingNumber: 'VN123',
      confirmedAt: '2026-12-23T17:00:00.000Z',
      createdAt: '2026-12-23T16:58:08.600Z',
      items: [
        {
          productId: 'product-1',
          productName: 'Set Bắc Ninh',
          unitPrice: 240_000,
          customizationDetails: [{ size: 'L', quantity: 1 }],
        },
      ],
    };

    beforeEach(() => {
      mockTxOrderRepository.find.mockResolvedValue([]);
      mockTxProductRepository.find.mockResolvedValue([{ id: 'product-1' }]);
    });

    it('keeps the old code, status, totals and dates without touching stock or notifying', async () => {
      const result = await service.importOrders([legacy]);

      expect(result).toEqual({ imported: ['DK-21309-88592'], skipped: [] });
      const created = new Date('2026-12-23T16:58:08.600Z');
      expect(mockCreateOrder).toHaveBeenCalledWith(
        expect.objectContaining({
          hash: 'DK-21309-88592',
          status: OrderStatus.DELIVERED,
          totalAmount: 240_000,
          discount: 0,
          userId: null,
          trackingNumber: 'VN123',
          confirmedAt: new Date('2026-12-23T17:00:00.000Z'),
          shippingCompletedAt: null,
          createdAt: created,
          updatedAt: created,
        }),
      );
      expect(mockTxOrderItemRepository.create).toHaveBeenCalledWith(
        expect.objectContaining({
          position: 0,
          productId: 'product-1',
          unitPrice: 240_000,
          isPreOrder: false,
          fulfillmentStatus: OrderItemFulfillmentStatus.Fulfilled,
        }),
      );
      expect(mockTxOrderRepository.save).toHaveBeenCalledTimes(1);
      expect(mockProductsService.decrementStock).not.toHaveBeenCalled();
      expect(mockPushNotifications.notifyAdmins).not.toHaveBeenCalled();
    });

    it('skips codes that already exist, so a re-run only adds what is missing', async () => {
      mockTxOrderRepository.find.mockResolvedValue([
        { hash: 'DK-21309-88592' },
      ]);

      const result = await service.importOrders([
        legacy,
        { ...legacy, hash: 'DK-00000-00001' },
      ]);

      expect(result).toEqual({
        imported: ['DK-00000-00001'],
        skipped: ['DK-21309-88592'],
      });
      expect(mockTxOrderRepository.save).toHaveBeenCalledTimes(1);
    });

    it('links no product when a line has none (a product gone from the catalogue)', async () => {
      await service.importOrders([
        {
          ...legacy,
          items: [{ ...legacy.items[0], productId: undefined }],
        },
      ]);

      expect(mockTxProductRepository.find).not.toHaveBeenCalled();
      expect(mockTxOrderItemRepository.create).toHaveBeenCalledWith(
        expect.objectContaining({
          productId: null,
          productName: 'Set Bắc Ninh',
        }),
      );
    });

    it('rejects unknown product ids and writes nothing', async () => {
      mockTxProductRepository.find.mockResolvedValue([]);

      await expect(service.importOrders([legacy])).rejects.toBeInstanceOf(
        BadRequestException,
      );
      expect(mockTxOrderRepository.save).not.toHaveBeenCalled();
    });

    it('rejects a batch that repeats a code', async () => {
      await expect(
        service.importOrders([legacy, legacy]),
      ).rejects.toBeInstanceOf(BadRequestException);
      expect(mockDataSource.transaction).not.toHaveBeenCalled();
    });
  });
});
