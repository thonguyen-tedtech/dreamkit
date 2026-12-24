import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * A product's category name is now derived from its type (the catalogue
 * tab). Rewrites existing names to match; `down` cannot restore the old
 * free-text values and leaves them as they are.
 */
export class CategoryFromProductType1798200000000 implements MigrationInterface {
  name = 'CategoryFromProductType1798200000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      UPDATE "products" SET "category" = CASE "type"
        WHEN 'set' THEN 'Set quần áo bóng đá'
        WHEN 'jersey' THEN 'Áo Jersey'
        WHEN 'polo' THEN 'Áo polo'
        WHEN 'club' THEN 'Áo đấu CLB'
        ELSE "category"
      END
    `);
  }

  public async down(): Promise<void> {
    // Old free-text categories are not kept; nothing to undo.
  }
}
