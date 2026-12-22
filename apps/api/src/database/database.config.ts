import { join } from 'path';
import { DataSourceOptions } from 'typeorm';

export const DEFAULT_DATABASE_URL =
  'postgres://dreamkit:dreamkit@localhost:15432/dreamkit';

/**
 * Connection options shared by the Nest app (`TypeOrmModule`) and the
 * standalone DataSource used by the TypeORM CLI and seed scripts.
 * Globs are relative to this file so they resolve to `.ts` under ts-node and
 * to `.js` once compiled into `dist/`.
 */
/**
 * `gen_random_uuid()` is built into PostgreSQL 13+, so no extension (and no
 * superuser `CREATE EXTENSION`) is needed for uuid primary keys.
 */
export const POSTGRES_UUID_OPTIONS = {
  uuidExtension: 'pgcrypto',
  installExtensions: false,
} as const;

export function buildDataSourceOptions(
  databaseUrl: string | undefined,
): DataSourceOptions {
  return {
    type: 'postgres',
    url: databaseUrl || DEFAULT_DATABASE_URL,
    entities: [join(__dirname, '..', '**', '*.entity.{ts,js}')],
    migrations: [join(__dirname, 'migrations', '*.{ts,js}')],
    synchronize: false,
    ...POSTGRES_UUID_OPTIONS,
  };
}
