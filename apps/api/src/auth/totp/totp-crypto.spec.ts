import { randomBytes } from 'crypto';
import {
  decryptSecret,
  encryptSecret,
  isEncrypted,
  parseEncryptionKey,
} from './totp-crypto';

describe('totp-crypto', () => {
  const key = randomBytes(32);

  it('round-trips and never stores the plaintext', () => {
    const stored = encryptSecret('JBSWY3DPEHPK3PXP', key, 'user-1');

    expect(isEncrypted(stored)).toBe(true);
    expect(stored).not.toContain('JBSWY3DPEHPK3PXP');
    expect(decryptSecret(stored, key, 'user-1')).toBe('JBSWY3DPEHPK3PXP');
  });

  it('uses a fresh IV each time', () => {
    expect(encryptSecret('A', key, 'u')).not.toBe(encryptSecret('A', key, 'u'));
  });

  it('fails with the wrong key, another user, or tampering', () => {
    const stored = encryptSecret('SECRET', key, 'user-1');

    expect(() => decryptSecret(stored, randomBytes(32), 'user-1')).toThrow();
    expect(() => decryptSecret(stored, key, 'user-2')).toThrow();
    const parts = stored.split(':');
    parts[4] = Buffer.from('tampered').toString('base64url');
    expect(() => decryptSecret(parts.join(':'), key, 'user-1')).toThrow();
  });

  it('accepts only a 32-byte base64 key', () => {
    expect(parseEncryptionKey(randomBytes(32).toString('base64'))).toHaveLength(
      32,
    );
    expect(parseEncryptionKey(randomBytes(16).toString('base64'))).toBeNull();
    expect(parseEncryptionKey('')).toBeNull();
    expect(parseEncryptionKey(undefined)).toBeNull();
  });
});
