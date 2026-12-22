import { Column, Entity } from 'typeorm';
import { ProductType } from '../../common/enums/product-type.enum';
import { BaseEntity } from '../../database/base.entity';
import { numberTransformer } from '../../database/transformers';

@Entity('products')
export class Product extends BaseEntity {
  @Column()
  name: string;

  @Column({ type: 'double precision', transformer: numberTransformer })
  price: number;

  @Column()
  category: string;

  @Column({ type: 'text', array: true, default: () => "'{}'" })
  colors: string[];

  @Column()
  primaryColor: string;

  @Column()
  image: string;

  @Column({ type: 'varchar' })
  type: ProductType;

  @Column({ default: false })
  isNew: boolean;

  @Column({ type: 'integer', default: 0 })
  stock: number;

  @Column({ type: 'varchar', nullable: true })
  collectionName?: string | null;

  @Column({ type: 'integer', default: 0 })
  collectionPosition: number;

  @Column({ type: 'varchar', nullable: true })
  videoUrl?: string | null;

  @Column({ default: false })
  isPreOrder: boolean;
}
