import { MigrationInterface, QueryRunner } from 'typeorm';
import { SNOWFLAKE_EPOCH_MS } from '../../common/snowflake';

/** Tables keyed by `id`, with the primary key constraint TypeORM named. */
const TABLES: ReadonlyArray<[table: string, pk: string]> = [
  ['users', 'PK_a3ffb1c0c8416b9fc6f907b7433'],
  ['products', 'PK_0806c755e0aca124e67c0cf6d7d'],
  ['product_images', 'PK_1974264ea7265989af8392f63a1'],
  ['orders', 'PK_710e2d4957aa5878dfe94e4ac2f'],
  ['order_items', 'PK_005269d8574e6fac0493715c308'],
  ['contacts', 'PK_b99cd40cfd66a99f1571f4f72e6'],
  ['discount_codes', 'PK_c0170a28d937472e9ce50fdce17'],
  ['push_subscriptions', 'PK_757fc8f00c34f66832668dc2e53'],
  ['user_totp', 'PK_dece6695cf64df5b400c53fe536'],
];

interface ForeignKey {
  table: string;
  column: string;
  references: string;
  name: string;
  onDelete: 'CASCADE' | 'SET NULL';
  nullable: boolean;
  index?: string;
  unique?: string;
}

const FOREIGN_KEYS: readonly ForeignKey[] = [
  {
    table: 'orders',
    column: 'userId',
    references: 'users',
    name: 'FK_151b79a83ba240b0cb31b2302d1',
    onDelete: 'SET NULL',
    nullable: true,
    index: 'IDX_151b79a83ba240b0cb31b2302d',
  },
  {
    table: 'order_items',
    column: 'orderId',
    references: 'orders',
    name: 'FK_f1d359a55923bb45b057fbdab0d',
    onDelete: 'CASCADE',
    nullable: false,
    index: 'IDX_f1d359a55923bb45b057fbdab0',
  },
  {
    table: 'order_items',
    column: 'productId',
    references: 'products',
    name: 'FK_cdb99c05982d5191ac8465ac010',
    onDelete: 'SET NULL',
    nullable: true,
  },
  {
    table: 'product_images',
    column: 'productId',
    references: 'products',
    name: 'FK_b367708bf720c8dd62fc6833161',
    onDelete: 'CASCADE',
    nullable: false,
    index: 'IDX_b367708bf720c8dd62fc683316',
  },
  {
    table: 'push_subscriptions',
    column: 'userId',
    references: 'users',
    name: 'FK_4cc061875e9eecc311a94b3e431',
    onDelete: 'CASCADE',
    nullable: false,
    index: 'IDX_4cc061875e9eecc311a94b3e43',
  },
  {
    table: 'user_totp',
    column: 'userId',
    references: 'users',
    name: 'FK_4a8f78aa9e60b43722573ead8a2',
    onDelete: 'CASCADE',
    nullable: false,
    unique: 'REL_4a8f78aa9e60b43722573ead8a',
  },
];

/**
 * Replaces every uuid primary key with a Snowflake id (bigint): the
 * milliseconds since 2024-01-01 in the upper bits, a 12-bit sequence below.
 * New rows get one from `snowflake_id()`. Existing rows get one built from
 * their own createdAt, so they keep sorting by creation time, and every
 * foreign key is carried over to the new ids.
 *
 * One-way: the old uuids are dropped, so `down` refuses to run.
 */
export class SnowflakeIds1798300000000 implements MigrationInterface {
  name = 'SnowflakeIds1798300000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`CREATE SEQUENCE IF NOT EXISTS "snowflake_seq"`);
    await queryRunner.query(`
      CREATE OR REPLACE FUNCTION snowflake_id() RETURNS bigint
      LANGUAGE sql VOLATILE AS $$
        SELECT ((floor(extract(epoch FROM clock_timestamp()) * 1000)::bigint
                 - ${SNOWFLAKE_EPOCH_MS}) << 22)
               | (nextval('snowflake_seq') % 4096)
      $$`);

    // 1. A new id for every row, from its createdAt. Rows created in the same
    //    millisecond get consecutive sequence numbers.
    for (const [table] of TABLES) {
      await queryRunner.query(
        `ALTER TABLE "${table}" ADD COLUMN "new_id" bigint`,
      );
      await queryRunner.query(`
        UPDATE "${table}" t SET "new_id" = s.v FROM (
          SELECT "id",
                 (GREATEST(floor(extract(epoch FROM "createdAt") * 1000)::bigint
                           - ${SNOWFLAKE_EPOCH_MS}, 0) << 22)
                 | ((row_number() OVER (ORDER BY "createdAt", "id") - 1) % 4096) AS v
          FROM "${table}"
        ) s WHERE t."id" = s."id"`);
    }

    // 2. Point every foreign key at the new ids.
    for (const fk of FOREIGN_KEYS) {
      await queryRunner.query(
        `ALTER TABLE "${fk.table}" ADD COLUMN "new_${fk.column}" bigint`,
      );
      await queryRunner.query(`
        UPDATE "${fk.table}" c SET "new_${fk.column}" = p."new_id"
        FROM "${fk.references}" p WHERE p."id" = c."${fk.column}"`);
      await queryRunner.query(
        `ALTER TABLE "${fk.table}" DROP CONSTRAINT "${fk.name}"`,
      );
    }

    // 3. Swap the primary keys.
    for (const [table, pk] of TABLES) {
      await queryRunner.query(`ALTER TABLE "${table}" DROP CONSTRAINT "${pk}"`);
      await queryRunner.query(`ALTER TABLE "${table}" DROP COLUMN "id"`);
      await queryRunner.query(
        `ALTER TABLE "${table}" RENAME COLUMN "new_id" TO "id"`,
      );
      await queryRunner.query(
        `ALTER TABLE "${table}" ALTER COLUMN "id" SET NOT NULL`,
      );
      await queryRunner.query(
        `ALTER TABLE "${table}" ALTER COLUMN "id" SET DEFAULT snowflake_id()`,
      );
      await queryRunner.query(
        `ALTER TABLE "${table}" ADD CONSTRAINT "${pk}" PRIMARY KEY ("id")`,
      );
    }

    // 4. Swap the foreign key columns and restore their indexes and constraints.
    for (const fk of FOREIGN_KEYS) {
      await queryRunner.query(
        `ALTER TABLE "${fk.table}" DROP COLUMN "${fk.column}"`,
      );
      await queryRunner.query(
        `ALTER TABLE "${fk.table}" RENAME COLUMN "new_${fk.column}" TO "${fk.column}"`,
      );
      if (!fk.nullable) {
        await queryRunner.query(
          `ALTER TABLE "${fk.table}" ALTER COLUMN "${fk.column}" SET NOT NULL`,
        );
      }
      if (fk.index) {
        await queryRunner.query(
          `CREATE INDEX "${fk.index}" ON "${fk.table}" ("${fk.column}")`,
        );
      }
      if (fk.unique) {
        await queryRunner.query(
          `ALTER TABLE "${fk.table}" ADD CONSTRAINT "${fk.unique}" UNIQUE ("${fk.column}")`,
        );
      }
      await queryRunner.query(
        `ALTER TABLE "${fk.table}" ADD CONSTRAINT "${fk.name}" FOREIGN KEY ("${fk.column}") REFERENCES "${fk.references}"("id") ON DELETE ${fk.onDelete} ON UPDATE NO ACTION`,
      );
    }
  }

  public down(): Promise<void> {
    return Promise.reject(
      new Error(
        'SnowflakeIds cannot be reverted: the old uuid keys were dropped. Restore a backup taken before it ran.',
      ),
    );
  }
}
