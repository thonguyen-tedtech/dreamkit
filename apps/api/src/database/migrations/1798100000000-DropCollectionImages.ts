import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * Catalogue collections now show each product's own images, so the separate
 * collection gallery table goes. Its rows are not carried over: `down`
 * recreates an empty table.
 */
export class DropCollectionImages1798100000000 implements MigrationInterface {
  name = 'DropCollectionImages1798100000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE IF EXISTS "collection_images"`);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `CREATE TABLE "collection_images" ("id" uuid NOT NULL DEFAULT gen_random_uuid(), "createdAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "updatedAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "productId" uuid NOT NULL, "url" character varying NOT NULL, "color" character varying NOT NULL, "position" integer NOT NULL DEFAULT '0', CONSTRAINT "PK_9eec481b818e35df4fa4f17a7b7" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_c3d2314ae210d5d46d8907b76e" ON "collection_images" ("productId") `,
    );
    await queryRunner.query(
      `ALTER TABLE "collection_images" ADD CONSTRAINT "FK_c3d2314ae210d5d46d8907b76e9" FOREIGN KEY ("productId") REFERENCES "products"("id") ON DELETE CASCADE ON UPDATE NO ACTION`,
    );
  }
}
