/**
 * Builds a VietQR (NAPAS 247, EMVCo merchant-presented) payload that banking
 * apps scan to pre-fill a transfer: beneficiary bank + account, amount and
 * transfer content.
 */
export interface VietQrInput {
  /** 6-digit NAPAS bank BIN, e.g. 970436 for Vietcombank. */
  bankBin: string;
  accountNumber: string;
  /** Amount in VND (whole dong). */
  amount: number;
  /** Transfer content; non-ASCII characters are stripped (banks reject them). */
  content: string;
}

const NAPAS_GUID = 'A000000727';
const SERVICE_ACCOUNT_TRANSFER = 'QRIBFTTA';
const CURRENCY_VND = '704';

function field(id: string, value: string): string {
  return `${id}${String(value.length).padStart(2, '0')}${value}`;
}

/** CRC-16/CCITT-FALSE (poly 0x1021, init 0xFFFF), as EMVCo requires. */
export function crc16(input: string): string {
  let crc = 0xffff;
  for (let i = 0; i < input.length; i += 1) {
    crc ^= input.charCodeAt(i) << 8;
    for (let bit = 0; bit < 8; bit += 1) {
      crc = crc & 0x8000 ? (crc << 1) ^ 0x1021 : crc << 1;
      crc &= 0xffff;
    }
  }
  return crc.toString(16).toUpperCase().padStart(4, '0');
}

/** Uppercase ASCII letters, digits and spaces only, max 25 chars. */
export function toTransferContent(text: string): string {
  return text
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D')
    .replace(/[^a-zA-Z0-9 ]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .toUpperCase()
    .slice(0, 25);
}

export function buildVietQrPayload({
  bankBin,
  accountNumber,
  amount,
  content,
}: VietQrInput): string {
  const beneficiary = field('00', bankBin) + field('01', accountNumber);
  const merchantAccount =
    field('00', NAPAS_GUID) +
    field('01', beneficiary) +
    field('02', SERVICE_ACCOUNT_TRANSFER);

  const body =
    field('00', '01') +
    // 12 = dynamic QR (amount is fixed for this order).
    field('01', '12') +
    field('38', merchantAccount) +
    field('53', CURRENCY_VND) +
    field('54', String(Math.round(amount))) +
    field('58', 'VN') +
    field('62', field('08', toTransferContent(content)));

  const withCrcTag = `${body}6304`;
  return withCrcTag + crc16(withCrcTag);
}
