import { Column, Entity } from 'typeorm';
import { DiscountCodeStatus } from '../../common/enums/discount-code-status.enum';
import { BaseEntity } from '../../database/base.entity';
import { numberTransformer } from '../../database/transformers';

@Entity('discount_codes')
export class DiscountCode extends BaseEntity {
  @Column({ unique: true })
  code: string;

  @Column({ type: 'double precision', transformer: numberTransformer })
  percent: number;

  @Column({ type: 'text' })
  description: string;

  @Column({
    type: 'double precision',
    default: 0,
    transformer: numberTransformer,
  })
  minOrderTotal: number;

  @Column({ type: 'varchar', default: DiscountCodeStatus.Active })
  status: DiscountCodeStatus;
}
