import { Column, Entity, Index, JoinColumn, ManyToOne } from 'typeorm';
import { BaseEntity } from '../../database/base.entity';
import { Product } from './product.entity';

@Entity('collection_images')
export class CollectionImage extends BaseEntity {
  @Index()
  @Column({ type: 'uuid' })
  productId: string;

  @ManyToOne(() => Product, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'productId' })
  product?: Product;

  @Column()
  url: string;

  @Column()
  color: string;

  @Column({ type: 'integer', default: 0 })
  position: number;
}
