import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { OrderStatus } from '../common/enums/order-status.enum';
import { ProductsService } from '../products/products.service';
import { UsersService } from '../users/users.service';
import { CreateOrderDto } from './dto/create-order.dto';
import { UpdateOrderDto } from './dto/update-order.dto';
import { Order, OrderDocument, OrderItem } from './entities/order.entity';

@Injectable()
export class OrdersService {
  constructor(
    @InjectModel(Order.name)
    private readonly orderModel: Model<OrderDocument>,
    private readonly usersService: UsersService,
    private readonly productsService: ProductsService,
  ) {}

  async create(createOrderDto: CreateOrderDto): Promise<OrderDocument> {
    await this.usersService.findEntityById(createOrderDto.userId);

    const items: OrderItem[] = [];
    let totalAmount = 0;

    for (const itemDto of createOrderDto.items) {
      const product = await this.productsService.findOne(itemDto.productId);

      if (product.stock < itemDto.quantity) {
        throw new BadRequestException(
          `Insufficient stock for product "${product.name}"`,
        );
      }

      await this.productsService.update(product.id, {
        stock: product.stock - itemDto.quantity,
      });

      const unitPrice = product.price;
      totalAmount += unitPrice * itemDto.quantity;

      items.push({
        product: product._id,
        quantity: itemDto.quantity,
        unitPrice,
      });
    }

    const order = new this.orderModel({
      user: createOrderDto.userId,
      items,
      totalAmount,
      status: createOrderDto.status ?? OrderStatus.PENDING,
    });

    const saved = await order.save();
    return saved.populate(['user', 'items.product']);
  }

  async findAll(): Promise<OrderDocument[]> {
    return this.orderModel
      .find()
      .populate(['user', 'items.product'])
      .sort({ createdAt: -1 })
      .exec();
  }

  async findOne(id: string): Promise<OrderDocument> {
    const order = await this.orderModel
      .findById(id)
      .populate(['user', 'items.product'])
      .exec();

    if (!order) {
      throw new NotFoundException(`Order with id "${id}" not found`);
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
