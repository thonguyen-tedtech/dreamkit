import { MigrationInterface, QueryRunner } from 'typeorm';

export class AddUserTotp1798013487417 implements MigrationInterface {
  name = 'AddUserTotp1798013487417';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `CREATE TABLE "user_totp" ("id" uuid NOT NULL DEFAULT gen_random_uuid(), "createdAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "updatedAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "userId" uuid NOT NULL, "secret" character varying, "pendingSecret" character varying, "enabledAt" TIMESTAMP WITH TIME ZONE, "lastUsedStep" integer, "failedAttempts" integer NOT NULL DEFAULT '0', "lockedUntil" TIMESTAMP WITH TIME ZONE, "resetTokenHash" character varying, "resetRequestedAt" TIMESTAMP WITH TIME ZONE, CONSTRAINT "REL_4a8f78aa9e60b43722573ead8a" UNIQUE ("userId"), CONSTRAINT "PK_dece6695cf64df5b400c53fe536" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `ALTER TABLE "user_totp" ADD CONSTRAINT "FK_4a8f78aa9e60b43722573ead8a2" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE NO ACTION`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "user_totp" DROP CONSTRAINT "FK_4a8f78aa9e60b43722573ead8a2"`,
    );
    await queryRunner.query(`DROP TABLE "user_totp"`);
  }
}
