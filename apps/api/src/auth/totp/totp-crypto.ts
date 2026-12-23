import { createCipheriv, createDecipheriv, randomBytes } from 'crypto';

/**
 * AES-256-GCM for TOTP secrets at rest. Stored as
 * `enc:v1:<iv>:<auth tag>:<ciphertext>` (base64url). The owning user id is
 * bound as additional data, so a ciphertext copied onto another user's row
 * fails to decrypt.
 */
const PREFIX = 'enc:v1:';
const IV_BYTES = 12;

/** `TOTP_ENCRYPTION_KEY`: 32 random bytes, base64 (`openssl rand -base64 32`). */
export function parseEncryptionKey(raw: string | undefined): Buffer | null {
  const value = raw?.trim();
  if (!value) return null;
  const key = Buffer.from(value, 'base64');
  return key.length === 32 ? key : null;
}

export function isEncrypted(stored: string): boolean {
  return stored.startsWith(PREFIX);
}

export function encryptSecret(
  plain: string,
  key: Buffer,
  userId: string,
): string {
  const iv = randomBytes(IV_BYTES);
  const cipher = createCipheriv('aes-256-gcm', key, iv);
  cipher.setAAD(Buffer.from(userId));
  const ciphertext = Buffer.concat([
    cipher.update(plain, 'utf8'),
    cipher.final(),
  ]);
  return [
    PREFIX.slice(0, -1),
    iv.toString('base64url'),
    cipher.getAuthTag().toString('base64url'),
    ciphertext.toString('base64url'),
  ].join(':');
}

/** Throws when the key is wrong or the value was tampered with. */
export function decryptSecret(
  stored: string,
  key: Buffer,
  userId: string,
): string {
  const [, , iv, tag, ciphertext] = stored.split(':');
  if (!iv || !tag || !ciphertext) {
    throw new Error('Malformed encrypted secret');
  }
  const decipher = createDecipheriv(
    'aes-256-gcm',
    key,
    Buffer.from(iv, 'base64url'),
  );
  decipher.setAAD(Buffer.from(userId));
  decipher.setAuthTag(Buffer.from(tag, 'base64url'));
  return Buffer.concat([
    decipher.update(Buffer.from(ciphertext, 'base64url')),
    decipher.final(),
  ]).toString('utf8');
}
