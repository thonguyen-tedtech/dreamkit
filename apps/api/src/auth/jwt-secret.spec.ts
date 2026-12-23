import { ConfigService } from '@nestjs/config';
import { resolveJwtSecret } from './jwt-secret';

const config = (env: Record<string, string | undefined>) =>
  ({ get: (key: string) => env[key] }) as unknown as ConfigService;

describe('resolveJwtSecret', () => {
  const strong = 'x'.repeat(48);

  it('returns a strong secret as is', () => {
    expect(
      resolveJwtSecret(config({ JWT_SECRET: strong, NODE_ENV: 'production' })),
    ).toBe(strong);
  });

  it.each([undefined, '', 'change-me', 'short'])(
    'refuses %p in production',
    (secret) => {
      expect(() =>
        resolveJwtSecret(
          config({ JWT_SECRET: secret, NODE_ENV: 'production' }),
        ),
      ).toThrow(/JWT_SECRET/);
    },
  );

  it('falls back with a warning outside production', () => {
    expect(resolveJwtSecret(config({}))).toBe(
      'insecure-development-jwt-secret',
    );
  });
});
