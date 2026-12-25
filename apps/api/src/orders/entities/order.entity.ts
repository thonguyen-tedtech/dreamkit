import {
  Column,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  OneToMany,
} from 'typeorm';
import { OrderItemFulfillmentStatus } from '../../common/enums/order-item-fulfillment-status.enum';
import { OrderStatus } from '../../common/enums/order-status.enum';
import { OrderType } from '../../common/enums/order-type.enum';
import { PaymentMethod } from '../../common/enums/payment-method.enum';
import { ProductDesignMode } from '../../common/enums/product-design-mode.enum';
import { BaseEntity } from '../../database/base.entity';
import { numberTransformer } from '../../database/transformers';
import { Product } from '../../products/entities/product.entity';
import { User } from '../../users/entities/user.entity';

export interface CustomizationDetail {
  size: string;
  name?: string;
  jerseyNumber?: string;
  quantity: number;
}

@Entity('orders')
export class Order extends BaseEntity {
  @Index()
  @Column({ type: 'bigint', nullable: true })
  userId?: string | null;

  @ManyToOne(() => User, { nullable: true, onDelete: 'SET NULL' })
  @JoinColumn({ name: 'userId' })
  user?: User | null;

  @OneToMany(() => OrderItem, (item) => item.order, { cascade: ['insert'] })
  items: OrderItem[];

  @Column({ type: 'varchar', default: OrderStatus.PENDING })
  status: OrderStatus;

  @Column({ type: 'varchar', default: OrderType.Single })
  orderType: OrderType;

  @Column({ type: 'varchar', default: ProductDesignMode.Standard })
  productDesignMode: ProductDesignMode;

  @Column({ type: 'text', array: true, default: () => "'{}'" })
  customDesignImages: string[];

  @Column({
    type: 'double precision',
    default: 0,
    transformer: numberTransformer,
  })
  totalAmount: number;

  @Column({
    type: 'double precision',
    default: 0,
    transformer: numberTransformer,
  })
  discount: number;

  @Column({ type: 'varchar', nullable: true })
  discountCode?: string | null;

  @Column({
    type: 'double precision',
    nullable: true,
    transformer: numberTransformer,
  })
  discountPercent?: number | null;

  @Column({ type: 'varchar' })
  paymentMethod: PaymentMethod;

  @Column({ default: false })
  isPaid: boolean;

  @Column({ unique: true })
  hash: string;

  @Column({ type: 'varchar', nullable: true })
  name?: string | null;

  @Column({ type: 'varchar', nullable: true })
  phone?: string | null;

  @Column({ type: 'varchar', nullable: true })
  email?: string | null;

  @Column({ type: 'text', nullable: true })
  note?: string | null;

  @Column({ type: 'text' })
  address: string;

  @Column({ type: 'varchar', nullable: true })
  trackingNumber?: string | null;

  @Column({ type: 'timestamptz', nullable: true })
  confirmedAt?: Date | null;

  @Column({ type: 'timestamptz', nullable: true })
  productionCompletedAt?: Date | null;

  @Column({ type: 'timestamptz', nullable: true })
  printingCompletedAt?: Date | null;

  @Column({ type: 'timestamptz', nullable: true })
  shippingCompletedAt?: Date | null;
}

@Entity('order_items')
export class OrderItem extends BaseEntity {
  @Index()
  @Column({ type: 'bigint' })
  orderId: string;

  @ManyToOne(() => Order, (order) => order.items, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'orderId' })
  order?: Order;

  /** Line order within the order (Mongo kept array order; SQL needs a column). */
  @Column({ type: 'integer', default: 0 })
  position: number;

  @Column({ type: 'bigint', nullable: true })
  productId?: string | null;

  @ManyToOne(() => Product, { nullable: true, onDelete: 'SET NULL' })
  @JoinColumn({ name: 'productId' })
  product?: Product | null;

  @Column({ type: 'varchar', nullable: true })
  productName?: string | null;

  /** Colour the customer picked (a product colour key); null when unknown. */
  @Column({ type: 'varchar', nullable: true })
  color?: string | null;

  @Column({ type: 'double precision', transformer: numberTransformer })
  unitPrice: number;

  @Column({ default: false })
  isPreOrder: boolean;

  @Column({ type: 'varchar', default: OrderItemFulfillmentStatus.Fulfilled })
  fulfillmentStatus: OrderItemFulfillmentStatus;

  @Column({ type: 'jsonb', default: () => "'[]'" })
  customizationDetails: CustomizationDetail[];

  /**
   * Not stored: the picture to show for this line, the product's image in
   * the picked colour, else its cover. Filled in on every order response.
   */
  image?: string | null;
}
