import { MigrationInterface, QueryRunner } from 'typeorm';

export class AddPushSubscriptions1798001582191 implements MigrationInterface {
  name = 'AddPushSubscriptions1798001582191';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `CREATE TABLE "push_subscriptions" ("id" uuid NOT NULL DEFAULT gen_random_uuid(), "createdAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "updatedAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "endpoint" text NOT NULL, "p256dh" character varying NOT NULL, "auth" character varying NOT NULL, "userId" uuid NOT NULL, "userAgent" character varying, CONSTRAINT "PK_757fc8f00c34f66832668dc2e53" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE UNIQUE INDEX "IDX_0008bdfd174e533a3f98bf9af1" ON "push_subscriptions"  ("endpoint") `,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_4cc061875e9eecc311a94b3e43" ON "push_subscriptions"  ("userId") `,
    );
    await queryRunner.query(
      `ALTER TABLE "push_subscriptions" ADD CONSTRAINT "FK_4cc061875e9eecc311a94b3e431" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE NO ACTION`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "push_subscriptions" DROP CONSTRAINT "FK_4cc061875e9eecc311a94b3e431"`,
    );
    await queryRunner.query(
      `DROP INDEX "public"."IDX_4cc061875e9eecc311a94b3e43"`,
    );
    await queryRunner.query(
      `DROP INDEX "public"."IDX_0008bdfd174e533a3f98bf9af1"`,
    );
    await queryRunner.query(`DROP TABLE "push_subscriptions"`);
  }
}
