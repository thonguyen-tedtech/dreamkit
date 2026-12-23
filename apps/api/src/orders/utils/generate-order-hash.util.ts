import { randomInt } from 'crypto';

/**
 * Public order code, e.g. `DK-48213-90577`. It's all a visitor needs to
 * track an order, so it's 10 digits from a CSPRNG (not derived from the
 * phone number or the clock, which made codes guessable).
 */
export function generateOrderHash(): string {
  const block = () => String(randomInt(0, 100_000)).padStart(5, '0');
  return `DK-${block()}-${block()}`;
}
