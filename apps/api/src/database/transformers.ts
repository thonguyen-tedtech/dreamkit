import { ValueTransformer } from 'typeorm';

/** Keeps `double precision` columns as JS numbers (pg may return strings for some numeric types). */
export const numberTransformer: ValueTransformer = {
  to: (value: number | null | undefined) => value,
  from: (value: string | number | null) =>
    value === null || value === undefined ? value : Number(value),
};
