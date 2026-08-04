import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { OrderItemFulfillmentStatus } from '../common/enums/order-item-fulfillment-status.enum';
import { UserRole } from '../common/enums/user-role.enum';
import { DiscountCodesService } from '../discount-codes/discount-codes.service';
import { ProductsService } from '../products/products.service';
import { UserDocument } from '../users/entities/user.entity';
import { CreateOrderDto } from './dto/create-order.dto';
import { UpdateOrderDto } from './dto/update-order.dto';
import { Order, OrderDocument, OrderItem } from './entities/order.entity';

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

    const items: OrderItem[] = [];
    let lineItemSum = 0;

    for (const itemDto of createOrderDto.items) {
      const product = await this.productsService.findOne(itemDto.productId);
      const unitPrice = product.price;

      if (product.isPreOrder) {
        items.push({
          product: product._id,
          quantity: itemDto.quantity,
          unitPrice,
          color: itemDto.color,
          size: itemDto.size,
          isPreOrder: true,
          preOrderAvailableDate: product.preOrderAvailableDate,
          fulfillmentStatus: OrderItemFulfillmentStatus.Pending,
        });
      } else {
        if (product.stock < itemDto.quantity) {
          throw new BadRequestException(
            `Insufficient stock for product "${product.name}"`,
          );
        }

        await this.productsService.update(product.id, {
          stock: product.stock - itemDto.quantity,
        });

        items.push({
          product: product._id,
          quantity: itemDto.quantity,
          unitPrice,
          color: itemDto.color,
          size: itemDto.size,
          isPreOrder: false,
          fulfillmentStatus: OrderItemFulfillmentStatus.Fulfilled,
        });
      }

      lineItemSum += unitPrice * itemDto.quantity;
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

    const order = new this.orderModel({
      user: currentUser?._id,
      items,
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
    const order = await this.orderModel
      .findByIdAndUpdate(id, updateOrderDto, { new: true })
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
