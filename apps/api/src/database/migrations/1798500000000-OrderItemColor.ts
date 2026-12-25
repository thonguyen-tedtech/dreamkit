import { MigrationInterface, QueryRunner } from 'typeorm';

/** The colour the customer picked for each order line. */
export class OrderItemColor1798500000000 implements MigrationInterface {
  name = 'OrderItemColor1798500000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "order_items" ADD "color" character varying`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`ALTER TABLE "order_items" DROP COLUMN "color"`);
  }
}
