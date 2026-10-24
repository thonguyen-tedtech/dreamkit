import { BadRequestException, NotFoundException } from '@nestjs/common';
import { getModelToken } from '@nestjs/mongoose';
import { Test, TestingModule } from '@nestjs/testing';
import { OrderItemFulfillmentStatus } from '../common/enums/order-item-fulfillment-status.enum';
import { OrderStatus } from '../common/enums/order-status.enum';
import { OrderType } from '../common/enums/order-type.enum';
import { PaymentMethod } from '../common/enums/payment-method.enum';
import { ProductDesignMode } from '../common/enums/product-design-mode.enum';
import { UserRole } from '../common/enums/user-role.enum';
import { DiscountCodesService } from '../discount-codes/discount-codes.service';
import { ProductsService } from '../products/products.service';
import { UserDocument } from '../users/entities/user.entity';
import { CreateOrderDto } from './dto/create-order.dto';
import { Order } from './entities/order.entity';
import { OrdersService } from './orders.service';

describe('OrdersService', () => {
  let service: OrdersService;

  const product = {
    _id: 'product-1',
    id: 'product-1',
    name: 'Test Jersey',
    price: 100_000,
    stock: 10,
  };

  const memberUser = {
    _id: 'user-1',
    role: UserRole.User,
    phone: '+1-555-0199',
  } as unknown as UserDocument;

  const adminUser = {
    _id: 'admin-1',
    role: UserRole.Admin,
  } as unknown as UserDocument;

  const otherMemberUser = {
    _id: 'user-2',
    role: UserRole.User,
  } as unknown as UserDocument;

  const preOrderProduct = {
    _id: 'preorder-product-1',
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
  let saveMock: jest.Mock;

  const mockOrderModel = Object.assign(
    jest.fn().mockImplementation((doc: Record<string, unknown>) => ({
      ...doc,
      save: saveMock,
    })),
    {
      find: jest.fn(),
      findOne: jest.fn(),
      findById: jest.fn(),
      findByIdAndUpdate: jest.fn(),
      findByIdAndDelete: jest.fn(),
    },
  );

  const mockProductsService = {
    findOne: jest.fn(),
    update: jest.fn(),
  };

  const mockDiscountCodesService = {
    resolveForCheckout: jest.fn(),
  };

  beforeEach(async () => {
    jest.clearAllMocks();

    savedOrder = { _id: 'order-1', hash: 'generated-uuid' };
    saveMock = jest.fn().mockImplementation(function (this: {
      populate: jest.Mock;
    }) {
      return Promise.resolve({
        ...savedOrder,
        populate: jest.fn().mockResolvedValue(savedOrder),
      });
    });

    mockProductsService.findOne.mockResolvedValue(product);
    mockProductsService.update.mockResolvedValue(product);

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        OrdersService,
        {
          provide: getModelToken(Order.name),
          useValue: mockOrderModel,
        },
        {
          provide: ProductsService,
          useValue: mockProductsService,
        },
        {
          provide: DiscountCodesService,
          useValue: mockDiscountCodesService,
        },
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

      expect(mockOrderModel).toHaveBeenCalledWith(
        expect.objectContaining({ user: undefined }),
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

      expect(mockOrderModel).toHaveBeenCalledWith(
        expect.objectContaining({ user: memberUser._id }),
      );
    });

    it('sets confirmedAt when the order is created by an admin', async () => {
      let constructedDoc: Record<string, unknown> | undefined;
      mockOrderModel.mockImplementationOnce((doc: Record<string, unknown>) => {
        constructedDoc = doc;
        return { ...doc, save: saveMock };
      });

      await service.create(guestDto, adminUser);

      expect(constructedDoc?.confirmedAt).toBeInstanceOf(Date);
    });

    it('leaves confirmedAt unset for a guest or member order', async () => {
      await service.create(guestDto, memberUser);

      expect(mockOrderModel).toHaveBeenCalledWith(
        expect.objectContaining({ confirmedAt: undefined }),
      );
    });

    it('throws BadRequestException when stock is insufficient', async () => {
      mockProductsService.findOne.mockResolvedValue({ ...product, stock: 1 });

      await expect(service.create(guestDto)).rejects.toThrow(
        BadRequestException,
      );
    });

    it('computes totalAmount as the line-item sum minus discount', async () => {
      await service.create({ ...guestDto, discount: 50_000 });

      expect(mockOrderModel).toHaveBeenCalledWith(
        expect.objectContaining({ totalAmount: 150_000, discount: 50_000 }),
      );
    });

    it('defaults discount to 0 when not supplied', async () => {
      await service.create(guestDto);

      expect(mockOrderModel).toHaveBeenCalledWith(
        expect.objectContaining({ totalAmount: 200_000, discount: 0 }),
      );
    });

    it('throws BadRequestException when discount exceeds the line-item sum', async () => {
      await expect(
        service.create({ ...guestDto, discount: 999_999 }),
      ).rejects.toThrow(BadRequestException);
    });

    it('returns the populated saved order', async () => {
      const result = await service.create(guestDto);

      expect(result).toEqual(savedOrder);
    });

    it('generates a server-side hash in the DK-<phone5>-<ts5> format (never caller-supplied)', async () => {
      let constructedDoc: Record<string, unknown> | undefined;
      mockOrderModel.mockImplementationOnce((doc: Record<string, unknown>) => {
        constructedDoc = doc;
        return { ...doc, save: saveMock };
      });

      await service.create(guestDto);

      expect(constructedDoc?.hash).toEqual(
        expect.stringMatching(/^DK-\d{5}-\d{5}$/),
      );
      expect(constructedDoc?.hash).toEqual(
        expect.stringContaining('DK-50100-'),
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
      expect(mockOrderModel).toHaveBeenCalledWith(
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

      await service.create({
        ...guestDto,
        discountCode: 'summer10',
        discount: 20_000,
      });

      // lineItemSum 200_000 -> afterPercent 180_000 -> totalAmount 160_000
      expect(mockOrderModel).toHaveBeenCalledWith(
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

      expect(mockOrderModel).toHaveBeenCalledWith(
        expect.objectContaining({ address: '1 Test St' }),
      );
    });

    it('persists customizationDetails (name, jerseyNumber, size, quantity) on an order item', async () => {
      let constructedDoc: Record<string, unknown> | undefined;
      mockOrderModel.mockImplementationOnce((doc: Record<string, unknown>) => {
        constructedDoc = doc;
        return { ...doc, save: saveMock };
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
      mockOrderModel.mockImplementationOnce((doc: Record<string, unknown>) => {
        constructedDoc = doc;
        return { ...doc, save: saveMock };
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

      expect(mockProductsService.update).toHaveBeenCalledWith('product-1', {
        stock: product.stock - 5,
      });
      expect(mockOrderModel).toHaveBeenCalledWith(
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
        mockOrderModel.mockImplementationOnce(
          (doc: Record<string, unknown>) => {
            constructedDoc = doc;
            return { ...doc, save: saveMock };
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

        expect(mockProductsService.update).not.toHaveBeenCalled();
        expect(constructedDoc?.items).toEqual([
          expect.objectContaining({
            customizationDetails: [{ size: 'M', quantity: 3 }],
            isPreOrder: true,
            fulfillmentStatus: OrderItemFulfillmentStatus.Pending,
          }),
        ]);
      },
    );

    it('defaults orderType to Single and productDesignMode to Standard, with status Pending', async () => {
      await service.create(guestDto);

      expect(mockOrderModel).toHaveBeenCalledWith(
        expect.objectContaining({
          orderType: OrderType.Single,
          productDesignMode: ProductDesignMode.Standard,
          status: OrderStatus.PENDING,
        }),
      );
    });

    it('accepts orderType Team independently of productDesignMode', async () => {
      await service.create({ ...guestDto, orderType: OrderType.Team });

      expect(mockOrderModel).toHaveBeenCalledWith(
        expect.objectContaining({
          orderType: OrderType.Team,
          productDesignMode: ProductDesignMode.Standard,
          status: OrderStatus.PENDING,
        }),
      );
    });

    it('sets status to In Production for a Custom productDesignMode order', async () => {
      await service.create({
        ...guestDto,
        items: [{ customizationDetails: [{ size: 'M', quantity: 2 }] }],
        productDesignMode: ProductDesignMode.Custom,
        customDesignImages: ['https://cdn.example.com/design.webp'],
        customPrice: 1_500_000,
      });

      expect(mockOrderModel).toHaveBeenCalledWith(
        expect.objectContaining({
          productDesignMode: ProductDesignMode.Custom,
          status: OrderStatus.IN_PRODUCTION,
          customDesignImages: ['https://cdn.example.com/design.webp'],
        }),
      );
    });

    it('stores Custom items without a product and skips product lookup and stock changes', async () => {
      await service.create({
        ...guestDto,
        items: [{ customizationDetails: [{ size: 'L', quantity: 3 }] }],
        productDesignMode: ProductDesignMode.Custom,
        customDesignImages: ['https://cdn.example.com/design.webp'],
        customPrice: 1_500_000,
      });

      expect(mockProductsService.findOne).not.toHaveBeenCalled();
      expect(mockProductsService.update).not.toHaveBeenCalled();
      expect(mockOrderModel).toHaveBeenCalledWith(
        expect.objectContaining({
          items: [
            {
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
        service.create({
          ...guestDto,
          productDesignMode: ProductDesignMode.Custom,
          customDesignImages: ['https://cdn.example.com/design.webp'],
          customPrice: 1_500_000,
        }),
      ).rejects.toThrow(BadRequestException);
      expect(mockOrderModel).not.toHaveBeenCalled();
    });

    it('uses customPrice as the order total for a Custom order', async () => {
      await service.create({
        ...guestDto,
        items: [{ customizationDetails: [{ size: 'M', quantity: 5 }] }],
        productDesignMode: ProductDesignMode.Custom,
        customDesignImages: ['https://cdn.example.com/design.webp'],
        customPrice: 1_500_000,
        discount: 100_000,
      });

      expect(mockOrderModel).toHaveBeenCalledWith(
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
      expect(mockOrderModel).not.toHaveBeenCalled();
    });

    it('rejects a Standard order that supplies customPrice', async () => {
      await expect(
        service.create({ ...guestDto, customPrice: 1_000 }),
      ).rejects.toThrow(BadRequestException);
      expect(mockOrderModel).not.toHaveBeenCalled();
    });

    it('rejects a Standard order item without a productId', async () => {
      await expect(
        service.create({
          ...guestDto,
          items: [{ customizationDetails: [{ size: 'M', quantity: 1 }] }],
        }),
      ).rejects.toThrow(BadRequestException);
      expect(mockOrderModel).not.toHaveBeenCalled();
    });

    it('defaults customDesignImages to an empty array when not supplied', async () => {
      await service.create(guestDto);

      expect(mockOrderModel).toHaveBeenCalledWith(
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

      expect(mockOrderModel).toHaveBeenCalledWith(
        expect.objectContaining({ totalAmount: 300_000 }),
      );
    });
  });

  describe('findAll', () => {
    it('returns all orders for an admin', async () => {
      const chain = {
        populate: jest.fn().mockReturnThis(),
        sort: jest.fn().mockReturnThis(),
        exec: jest.fn().mockResolvedValue([savedOrder]),
      };
      mockOrderModel.find.mockReturnValue(chain);

      await service.findAll(adminUser);

      expect(mockOrderModel.find).toHaveBeenCalledWith({});
    });

    it('filters to own orders for a member', async () => {
      const chain = {
        populate: jest.fn().mockReturnThis(),
        sort: jest.fn().mockReturnThis(),
        exec: jest.fn().mockResolvedValue([savedOrder]),
      };
      mockOrderModel.find.mockReturnValue(chain);

      await service.findAll(memberUser);

      expect(mockOrderModel.find).toHaveBeenCalledWith({
        user: memberUser._id,
      });
    });
  });

  describe('findOne', () => {
    it('returns the order for its owner', async () => {
      const order = { _id: 'order-1', user: memberUser._id };
      mockOrderModel.findById.mockReturnValue({
        populate: jest.fn().mockReturnThis(),
        exec: jest.fn().mockResolvedValue(order),
      });

      const result = await service.findOne('order-1', memberUser);

      expect(result).toEqual(order);
    });

    it('returns any order for an admin', async () => {
      const order = { _id: 'order-1', user: memberUser._id };
      mockOrderModel.findById.mockReturnValue({
        populate: jest.fn().mockReturnThis(),
        exec: jest.fn().mockResolvedValue(order),
      });

      const result = await service.findOne('order-1', adminUser);

      expect(result).toEqual(order);
    });

    it('throws NotFoundException when a non-owner member requests the order', async () => {
      const order = { _id: 'order-1', user: memberUser._id };
      mockOrderModel.findById.mockReturnValue({
        populate: jest.fn().mockReturnThis(),
        exec: jest.fn().mockResolvedValue(order),
      });

      await expect(service.findOne('order-1', otherMemberUser)).rejects.toThrow(
        NotFoundException,
      );
    });

    it('throws NotFoundException when the id does not exist', async () => {
      mockOrderModel.findById.mockReturnValue({
        populate: jest.fn().mockReturnThis(),
        exec: jest.fn().mockResolvedValue(null),
      });

      await expect(service.findOne('missing', adminUser)).rejects.toThrow(
        NotFoundException,
      );
    });
  });

  describe('findByHash', () => {
    it('returns the order matching the hash', async () => {
      const order = { _id: 'order-1', hash: 'abc-123' };
      mockOrderModel.findOne.mockReturnValue({
        populate: jest.fn().mockReturnThis(),
        exec: jest.fn().mockResolvedValue(order),
      });

      const result = await service.findByHash('abc-123');

      expect(mockOrderModel.findOne).toHaveBeenCalledWith({
        hash: 'abc-123',
      });
      expect(result).toEqual(order);
    });

    it('throws NotFoundException when no order matches the hash', async () => {
      mockOrderModel.findOne.mockReturnValue({
        populate: jest.fn().mockReturnThis(),
        exec: jest.fn().mockResolvedValue(null),
      });

      await expect(service.findByHash('unknown')).rejects.toThrow(
        NotFoundException,
      );
    });
  });

  describe('update', () => {
    it('throws NotFoundException when order id does not exist', async () => {
      mockOrderModel.findByIdAndUpdate.mockReturnValue({
        populate: jest.fn().mockReturnThis(),
        exec: jest.fn().mockResolvedValue(null),
      });

      await expect(
        service.update('order-1', { status: undefined }),
      ).rejects.toThrow(NotFoundException);
    });

    it('updates order status when id exists', async () => {
      const order = { _id: 'order-1', status: 'confirmed' };
      mockOrderModel.findByIdAndUpdate.mockReturnValue({
        populate: jest.fn().mockReturnThis(),
        exec: jest.fn().mockResolvedValue(order),
      });

      const result = await service.update('order-1', {
        status: OrderStatus.CONFIRMED,
      });

      expect(result).toEqual(order);
    });

    it('sets confirmedAt when status is updated to Confirmed', async () => {
      mockOrderModel.findByIdAndUpdate.mockReturnValue({
        populate: jest.fn().mockReturnThis(),
        exec: jest.fn().mockResolvedValue({ _id: 'order-1' }),
      });

      await service.update('order-1', { status: OrderStatus.CONFIRMED });

      const [, update] = mockOrderModel.findByIdAndUpdate.mock.calls[0] as [
        string,
        { status: OrderStatus; confirmedAt: unknown },
      ];
      expect(update.status).toEqual(OrderStatus.CONFIRMED);
      expect(update.confirmedAt).toBeInstanceOf(Date);
    });

    it('does not set confirmedAt for a non-Confirmed status update', async () => {
      mockOrderModel.findByIdAndUpdate.mockReturnValue({
        populate: jest.fn().mockReturnThis(),
        exec: jest.fn().mockResolvedValue({ _id: 'order-1' }),
      });

      await service.update('order-1', { isPaid: true });

      expect(mockOrderModel.findByIdAndUpdate).toHaveBeenCalledWith(
        'order-1',
        { isPaid: true },
        { new: true },
      );
    });

    it.each([
      [OrderStatus.IN_PRODUCTION, 'productionCompletedAt'],
      [OrderStatus.PRINTING, 'printingCompletedAt'],
      [OrderStatus.SHIPPING, 'shippingCompletedAt'],
    ])(
      'when status is updated to %s, sets %s',
      async (status, timestampField) => {
        mockOrderModel.findByIdAndUpdate.mockReturnValue({
          populate: jest.fn().mockReturnThis(),
          exec: jest.fn().mockResolvedValue({ _id: 'order-1' }),
        });

        await service.update('order-1', { status });

        const [, update] = mockOrderModel.findByIdAndUpdate.mock.calls[0] as [
          string,
          Record<string, unknown>,
        ];
        expect(update.status).toEqual(status);
        expect(update[timestampField]).toBeInstanceOf(Date);
      },
    );

    it('throws BadRequestException when marking Delivered without a tracking number', async () => {
      mockOrderModel.findById.mockReturnValue({
        exec: jest
          .fn()
          .mockResolvedValue({ _id: 'order-1', trackingNumber: undefined }),
      });

      await expect(
        service.update('order-1', { status: OrderStatus.DELIVERED }),
      ).rejects.toThrow(BadRequestException);

      expect(mockOrderModel.findByIdAndUpdate).not.toHaveBeenCalled();
    });

    it('allows marking Delivered when trackingNumber is supplied in the update', async () => {
      mockOrderModel.findById.mockReturnValue({
        exec: jest
          .fn()
          .mockResolvedValue({ _id: 'order-1', trackingNumber: undefined }),
      });
      const order = {
        _id: 'order-1',
        status: 'delivered',
        trackingNumber: 'VN123',
      };
      mockOrderModel.findByIdAndUpdate.mockReturnValue({
        populate: jest.fn().mockReturnThis(),
        exec: jest.fn().mockResolvedValue(order),
      });

      const result = await service.update('order-1', {
        status: OrderStatus.DELIVERED,
        trackingNumber: 'VN123',
      });

      expect(result).toEqual(order);
    });

    it('allows marking Delivered when trackingNumber already exists on the order', async () => {
      mockOrderModel.findById.mockReturnValue({
        exec: jest
          .fn()
          .mockResolvedValue({ _id: 'order-1', trackingNumber: 'VN123' }),
      });
      const order = {
        _id: 'order-1',
        status: 'delivered',
        trackingNumber: 'VN123',
      };
      mockOrderModel.findByIdAndUpdate.mockReturnValue({
        populate: jest.fn().mockReturnThis(),
        exec: jest.fn().mockResolvedValue(order),
      });

      const result = await service.update('order-1', {
        status: OrderStatus.DELIVERED,
      });

      expect(result).toEqual(order);
    });
  });

  describe('remove', () => {
    it('throws NotFoundException when order id does not exist', async () => {
      mockOrderModel.findByIdAndDelete.mockReturnValue({
        exec: jest.fn().mockResolvedValue(null),
      });

      await expect(service.remove('order-1')).rejects.toThrow(
        NotFoundException,
      );
    });

    it('removes the order when id exists', async () => {
      mockOrderModel.findByIdAndDelete.mockReturnValue({
        exec: jest.fn().mockResolvedValue(savedOrder),
      });

      await expect(service.remove('order-1')).resolves.toBeUndefined();
    });
  });
});
