const UNIT_MS: Record<string, number> = {
  s: 1000,
  m: 60_000,
  h: 3_600_000,
  d: 86_400_000,
};

/** Parses JWT_EXPIRES_IN values such as `1d`, `24h`, or plain seconds. */
export function parseExpiresInToMs(expiresIn: string): number {
  const match = /^(\d+)([smhd])?$/.exec(expiresIn.trim());
  if (!match) {
    return UNIT_MS.d;
  }

  const value = Number.parseInt(match[1], 10);
  const unit = match[2] ?? 's';
  return value * (UNIT_MS[unit] ?? UNIT_MS.s);
}
