import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * Contact messages are reached by phone; the site never asked for an email
 * (it made up `lead-<phone>@dreamkit.vn`). Phone becomes required and email
 * goes. A message that somehow has no phone keeps its email in the phone
 * column, so no way of reaching the sender is lost.
 */
export class ContactsDropEmail1798400000000 implements MigrationInterface {
  name = 'ContactsDropEmail1798400000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `UPDATE "contacts" SET "phone" = "email" WHERE "phone" IS NULL OR "phone" = ''`,
    );
    await queryRunner.query(
      `ALTER TABLE "contacts" ALTER COLUMN "phone" SET NOT NULL`,
    );
    await queryRunner.query(`ALTER TABLE "contacts" DROP COLUMN "email"`);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "contacts" ADD "email" character varying NOT NULL DEFAULT ''`,
    );
    await queryRunner.query(
      `ALTER TABLE "contacts" ALTER COLUMN "email" DROP DEFAULT`,
    );
    await queryRunner.query(
      `ALTER TABLE "contacts" ALTER COLUMN "phone" DROP NOT NULL`,
    );
  }
}
