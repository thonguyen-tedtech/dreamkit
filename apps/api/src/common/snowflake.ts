import {
  BadRequestException,
  Injectable,
  type PipeTransform,
} from '@nestjs/common';
import { ValidateBy, type ValidationOptions } from 'class-validator';

/**
 * Every primary key is a Snowflake id: a 64-bit integer made of the
 * milliseconds since SNOWFLAKE_EPOCH_MS (upper 41 bits) and a 12-bit
 * sequence, generated in Postgres by `snowflake_id()` (see the
 * SnowflakeIds migration). Ids sort by creation time.
 *
 * Postgres returns bigint as a string and a 64-bit value does not fit in a
 * JavaScript number, so ids stay strings in TypeScript and in JSON.
 */
export const SNOWFLAKE_EPOCH_MS = 1704067200000; // 2024-01-01T00:00:00Z

const SNOWFLAKE_PATTERN = /^[1-9]\d{0,18}$/;
const MAX_BIGINT = 9223372036854775807n;

export function isSnowflakeId(value: unknown): value is string {
  return (
    typeof value === 'string' &&
    SNOWFLAKE_PATTERN.test(value) &&
    BigInt(value) <= MAX_BIGINT
  );
}

/** When the id was generated, read back from its upper bits. */
export function snowflakeTimestamp(id: string): Date {
  return new Date(Number(BigInt(id) >> 22n) + SNOWFLAKE_EPOCH_MS);
}

/** DTO field holding the id of another row. */
export function IsSnowflakeId(options?: ValidationOptions): PropertyDecorator {
  return ValidateBy(
    {
      name: 'isSnowflakeId',
      validator: {
        validate: (value) => isSnowflakeId(value),
        defaultMessage: (args) =>
          `${args?.property ?? 'id'} must be a valid id`,
      },
    },
    options,
  );
}

/** Route param holding an id: a malformed one is a 400, not a database error. */
@Injectable()
export class ParseSnowflakePipe implements PipeTransform<string, string> {
  transform(value: string): string {
    if (!isSnowflakeId(value)) {
      throw new BadRequestException('Validation failed (id is expected)');
    }
    return value;
  }
}
