import { CreateDateColumn, PrimaryColumn, UpdateDateColumn } from 'typeorm';

/**
 * Shared primary key + timestamps for every table. The key is a Snowflake id
 * (bigint) that Postgres fills in with `snowflake_id()`; see common/snowflake.
 */
export abstract class BaseEntity {
  @PrimaryColumn({ type: 'bigint', default: () => 'snowflake_id()' })
  id: string;

  @CreateDateColumn({ type: 'timestamptz' })
  createdAt: Date;

  @UpdateDateColumn({ type: 'timestamptz' })
  updatedAt: Date;
}
