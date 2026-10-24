import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { OrderItemFulfillmentStatus } from '../common/enums/order-item-fulfillment-status.enum';
import { OrderStatus } from '../common/enums/order-status.enum';
import { OrderType } from '../common/enums/order-type.enum';
import { ProductDesignMode } from '../common/enums/product-design-mode.enum';
import { UserRole } from '../common/enums/user-role.enum';
import { DiscountCodesService } from '../discount-codes/discount-codes.service';
import { ProductsService } from '../products/products.service';
import { UserDocument } from '../users/entities/user.entity';
import { CreateOrderDto } from './dto/create-order.dto';
import { UpdateOrderDto } from './dto/update-order.dto';
import { Order, OrderDocument, OrderItem } from './entities/order.entity';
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

@Injectable()
export class OrdersService {
  constructor(
    @InjectModel(Order.name)
    private readonly orderModel: Model<OrderDocument>,
    private readonly productsService: ProductsService,
    private readonly discountCodesService: DiscountCodesService,
  ) {}

  async create(
    createOrderDto: CreateOrderDto,
    currentUser?: UserDocument,
  ): Promise<OrderDocument> {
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

    const items: OrderItem[] = [];
    let lineItemSum = createOrderDto.customPrice ?? 0;

    for (const itemDto of createOrderDto.items) {
      if (isCustom) {
        if (itemDto.productId !== undefined) {
          throw new BadRequestException(
            'productId must not be provided when productDesignMode is Custom',
          );
        }

        items.push({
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

      const product = await this.productsService.findOne(itemDto.productId);
      const unitPrice = product.price;
      const totalQuantity = itemDto.customizationDetails.reduce(
        (sum, detail) => sum + detail.quantity,
        0,
      );

      if (product.isPreOrder) {
        items.push({
          product: product._id,
          productName: product.name,
          unitPrice,
          isPreOrder: true,
          fulfillmentStatus: OrderItemFulfillmentStatus.Pending,
          customizationDetails: itemDto.customizationDetails,
        });
      } else {
        if (product.stock < totalQuantity) {
          throw new BadRequestException(
            `Insufficient stock for product "${product.name}"`,
          );
        }

        await this.productsService.update(product.id, {
          stock: product.stock - totalQuantity,
        });

        items.push({
          product: product._id,
          productName: product.name,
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
      throw new BadRequestException(
        'phone is required to generate an order hash',
      );
    }

    const orderType = createOrderDto.orderType ?? OrderType.Single;
    const status =
      productDesignMode === ProductDesignMode.Custom
        ? OrderStatus.IN_PRODUCTION
        : OrderStatus.PENDING;

    const order = new this.orderModel({
      user: currentUser?._id,
      items,
      status,
      orderType,
      productDesignMode,
      confirmedAt:
        currentUser?.role === UserRole.Admin ? new Date() : undefined,
      customDesignImages: createOrderDto.customDesignImages ?? [],
      totalAmount: afterPercent - discount,
      discount,
      discountCode,
      discountPercent,
      paymentMethod: createOrderDto.paymentMethod,
      address: createOrderDto.address,
      name: createOrderDto.name,
      phone: createOrderDto.phone,
      email: createOrderDto.email,
      note: createOrderDto.note,
      hash: generateOrderHash(phone),
    });

    const saved = await order.save();
    return saved.populate(['user', 'items.product']);
  }

  async findAll(currentUser: UserDocument): Promise<OrderDocument[]> {
    const filter =
      currentUser.role === UserRole.Admin ? {} : { user: currentUser._id };

    return this.orderModel
      .find(filter)
      .populate(['user', 'items.product'])
      .sort({ createdAt: -1 })
      .exec();
  }

  async findOne(id: string, currentUser: UserDocument): Promise<OrderDocument> {
    const order = await this.orderModel
      .findById(id)
      .populate(['user', 'items.product'])
      .exec();

    if (
      !order ||
      (currentUser.role !== UserRole.Admin &&
        order.user?.toString() !== currentUser._id.toString())
    ) {
      throw new NotFoundException(`Order with id "${id}" not found`);
    }

    return order;
  }

  async findByHash(hash: string): Promise<OrderDocument> {
    const order = await this.orderModel
      .findOne({ hash })
      .populate(['user', 'items.product'])
      .exec();

    if (!order) {
      throw new NotFoundException(`Order with hash "${hash}" not found`);
    }

    return order;
  }

  async update(
    id: string,
    updateOrderDto: UpdateOrderDto,
  ): Promise<OrderDocument> {
    if (updateOrderDto.status === OrderStatus.DELIVERED) {
      const existing = await this.orderModel.findById(id).exec();

      if (!existing) {
        throw new NotFoundException(`Order with id "${id}" not found`);
      }

      if (!updateOrderDto.trackingNumber && !existing.trackingNumber) {
        throw new BadRequestException(
          'trackingNumber is required to mark an order as delivered',
        );
      }
    }

    const timestampField = updateOrderDto.status
      ? STATUS_TIMESTAMP_FIELDS[updateOrderDto.status]
      : undefined;

    const update = timestampField
      ? { ...updateOrderDto, [timestampField]: new Date() }
      : updateOrderDto;

    const order = await this.orderModel
      .findByIdAndUpdate(id, update, { new: true })
      .populate(['user', 'items.product'])
      .exec();

    if (!order) {
      throw new NotFoundException(`Order with id "${id}" not found`);
    }

    return order;
  }

  async remove(id: string): Promise<void> {
    const result = await this.orderModel.findByIdAndDelete(id).exec();

    if (!result) {
      throw new NotFoundException(`Order with id "${id}" not found`);
    }
  }
}
