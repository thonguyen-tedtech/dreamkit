export function generateOrderHash(
  phone: string,
  timestamp: number = Date.now(),
): string {
  const phoneSuffix = phone.replace(/\D/g, '').slice(-5).padStart(5, '0');
  const timestampSuffix = String(timestamp).slice(-5).padStart(5, '0');

  return `DK-${phoneSuffix}-${timestampSuffix}`;
}
