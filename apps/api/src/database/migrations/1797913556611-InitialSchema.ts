import { MigrationInterface, QueryRunner } from 'typeorm';

export class InitialSchema1797913556611 implements MigrationInterface {
  name = 'InitialSchema1797913556611';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `CREATE TABLE "contacts" ("id" uuid NOT NULL DEFAULT gen_random_uuid(), "createdAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "updatedAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "name" character varying NOT NULL, "email" character varying NOT NULL, "phone" character varying, "message" text NOT NULL, "status" character varying NOT NULL DEFAULT 'unread', CONSTRAINT "PK_b99cd40cfd66a99f1571f4f72e6" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_bda5fb302cdf47f47aceb3c100" ON "contacts"  ("status") `,
    );
    await queryRunner.query(
      `CREATE TABLE "discount_codes" ("id" uuid NOT NULL DEFAULT gen_random_uuid(), "createdAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "updatedAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "code" character varying NOT NULL, "percent" double precision NOT NULL, "description" text NOT NULL, "minOrderTotal" double precision NOT NULL DEFAULT '0', "status" character varying NOT NULL DEFAULT 'active', CONSTRAINT "UQ_b967edd0d46547d4a92b4a1c6b3" UNIQUE ("code"), CONSTRAINT "PK_c0170a28d937472e9ce50fdce17" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE TABLE "products" ("id" uuid NOT NULL DEFAULT gen_random_uuid(), "createdAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "updatedAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "name" character varying NOT NULL, "price" double precision NOT NULL, "category" character varying NOT NULL, "colors" text array NOT NULL DEFAULT '{}', "primaryColor" character varying NOT NULL, "image" character varying NOT NULL, "type" character varying NOT NULL, "isNew" boolean NOT NULL DEFAULT false, "stock" integer NOT NULL DEFAULT '0', "collectionName" character varying, "collectionPosition" integer NOT NULL DEFAULT '0', "videoUrl" character varying, "isPreOrder" boolean NOT NULL DEFAULT false, CONSTRAINT "PK_0806c755e0aca124e67c0cf6d7d" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE TABLE "users" ("id" uuid NOT NULL DEFAULT gen_random_uuid(), "createdAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "updatedAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "email" character varying NOT NULL, "name" character varying NOT NULL, "password" character varying NOT NULL, "role" character varying NOT NULL DEFAULT 'user', "address" character varying NOT NULL, "phone" character varying NOT NULL, "isEmailVerified" boolean NOT NULL DEFAULT false, "emailVerificationToken" character varying, "emailVerificationExpires" TIMESTAMP WITH TIME ZONE, CONSTRAINT "UQ_97672ac88f789774dd47f7c8be3" UNIQUE ("email"), CONSTRAINT "PK_a3ffb1c0c8416b9fc6f907b7433" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE TABLE "orders" ("id" uuid NOT NULL DEFAULT gen_random_uuid(), "createdAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "updatedAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "userId" uuid, "status" character varying NOT NULL DEFAULT 'pending', "orderType" character varying NOT NULL DEFAULT 'single', "productDesignMode" character varying NOT NULL DEFAULT 'standard', "customDesignImages" text array NOT NULL DEFAULT '{}', "totalAmount" double precision NOT NULL DEFAULT '0', "discount" double precision NOT NULL DEFAULT '0', "discountCode" character varying, "discountPercent" double precision, "paymentMethod" character varying NOT NULL, "isPaid" boolean NOT NULL DEFAULT false, "hash" character varying NOT NULL, "name" character varying, "phone" character varying, "email" character varying, "note" text, "address" text NOT NULL, "trackingNumber" character varying, "confirmedAt" TIMESTAMP WITH TIME ZONE, "productionCompletedAt" TIMESTAMP WITH TIME ZONE, "printingCompletedAt" TIMESTAMP WITH TIME ZONE, "shippingCompletedAt" TIMESTAMP WITH TIME ZONE, CONSTRAINT "UQ_13ab9c024e81573c05451b9004f" UNIQUE ("hash"), CONSTRAINT "PK_710e2d4957aa5878dfe94e4ac2f" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_151b79a83ba240b0cb31b2302d" ON "orders"  ("userId") `,
    );
    await queryRunner.query(
      `CREATE TABLE "order_items" ("id" uuid NOT NULL DEFAULT gen_random_uuid(), "createdAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "updatedAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "orderId" uuid NOT NULL, "position" integer NOT NULL DEFAULT '0', "productId" uuid, "productName" character varying, "unitPrice" double precision NOT NULL, "isPreOrder" boolean NOT NULL DEFAULT false, "fulfillmentStatus" character varying NOT NULL DEFAULT 'fulfilled', "customizationDetails" jsonb NOT NULL DEFAULT '[]', CONSTRAINT "PK_005269d8574e6fac0493715c308" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_f1d359a55923bb45b057fbdab0" ON "order_items"  ("orderId") `,
    );
    await queryRunner.query(
      `CREATE TABLE "collection_images" ("id" uuid NOT NULL DEFAULT gen_random_uuid(), "createdAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "updatedAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "productId" uuid NOT NULL, "url" character varying NOT NULL, "color" character varying NOT NULL, "position" integer NOT NULL DEFAULT '0', CONSTRAINT "PK_9eec481b818e35df4fa4f17a7b7" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_c3d2314ae210d5d46d8907b76e" ON "collection_images"  ("productId") `,
    );
    await queryRunner.query(
      `CREATE TABLE "product_images" ("id" uuid NOT NULL DEFAULT gen_random_uuid(), "createdAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "updatedAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "productId" uuid NOT NULL, "url" character varying NOT NULL, "color" character varying NOT NULL, "position" integer NOT NULL DEFAULT '0', CONSTRAINT "PK_1974264ea7265989af8392f63a1" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_b367708bf720c8dd62fc683316" ON "product_images"  ("productId") `,
    );
    await queryRunner.query(
      `ALTER TABLE "orders" ADD CONSTRAINT "FK_151b79a83ba240b0cb31b2302d1" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "order_items" ADD CONSTRAINT "FK_f1d359a55923bb45b057fbdab0d" FOREIGN KEY ("orderId") REFERENCES "orders"("id") ON DELETE CASCADE ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "order_items" ADD CONSTRAINT "FK_cdb99c05982d5191ac8465ac010" FOREIGN KEY ("productId") REFERENCES "products"("id") ON DELETE SET NULL ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "collection_images" ADD CONSTRAINT "FK_c3d2314ae210d5d46d8907b76e9" FOREIGN KEY ("productId") REFERENCES "products"("id") ON DELETE CASCADE ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "product_images" ADD CONSTRAINT "FK_b367708bf720c8dd62fc6833161" FOREIGN KEY ("productId") REFERENCES "products"("id") ON DELETE CASCADE ON UPDATE NO ACTION`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "product_images" DROP CONSTRAINT "FK_b367708bf720c8dd62fc6833161"`,
    );
    await queryRunner.query(
      `ALTER TABLE "collection_images" DROP CONSTRAINT "FK_c3d2314ae210d5d46d8907b76e9"`,
    );
    await queryRunner.query(
      `ALTER TABLE "order_items" DROP CONSTRAINT "FK_cdb99c05982d5191ac8465ac010"`,
    );
    await queryRunner.query(
      `ALTER TABLE "order_items" DROP CONSTRAINT "FK_f1d359a55923bb45b057fbdab0d"`,
    );
    await queryRunner.query(
      `ALTER TABLE "orders" DROP CONSTRAINT "FK_151b79a83ba240b0cb31b2302d1"`,
    );
    await queryRunner.query(
      `DROP INDEX "public"."IDX_b367708bf720c8dd62fc683316"`,
    );
    await queryRunner.query(`DROP TABLE "product_images"`);
    await queryRunner.query(
      `DROP INDEX "public"."IDX_c3d2314ae210d5d46d8907b76e"`,
    );
    await queryRunner.query(`DROP TABLE "collection_images"`);
    await queryRunner.query(
      `DROP INDEX "public"."IDX_f1d359a55923bb45b057fbdab0"`,
    );
    await queryRunner.query(`DROP TABLE "order_items"`);
    await queryRunner.query(
      `DROP INDEX "public"."IDX_151b79a83ba240b0cb31b2302d"`,
    );
    await queryRunner.query(`DROP TABLE "orders"`);
    await queryRunner.query(`DROP TABLE "users"`);
    await queryRunner.query(`DROP TABLE "products"`);
    await queryRunner.query(`DROP TABLE "discount_codes"`);
    await queryRunner.query(
      `DROP INDEX "public"."IDX_bda5fb302cdf47f47aceb3c100"`,
    );
    await queryRunner.query(`DROP TABLE "contacts"`);
  }
}
