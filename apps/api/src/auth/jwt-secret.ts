import { Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

const PLACEHOLDERS = new Set(['change-me', 'changeme', 'secret', 'jwt-secret']);
const MIN_LENGTH = 32;
let warned = false;

/**
 * The key that signs sessions. Anyone who knows it can mint an admin token,
 * so production refuses to boot on a missing, placeholder or short value.
 * Development falls back to a fixed key with a warning.
 */
export function resolveJwtSecret(config: ConfigService): string {
  const secret = config.get<string>('JWT_SECRET')?.trim() ?? '';
  const weak =
    secret.length < MIN_LENGTH || PLACEHOLDERS.has(secret.toLowerCase());

  if (!weak) return secret;

  if (config.get<string>('NODE_ENV') === 'production') {
    throw new Error(
      `JWT_SECRET must be a random value of at least ${MIN_LENGTH} characters (try: openssl rand -base64 48).`,
    );
  }
  if (!warned) {
    warned = true;
    new Logger('Auth').warn(
      'JWT_SECRET is missing or weak; using an insecure development key.',
    );
  }
  return secret || 'insecure-development-jwt-secret';
}
