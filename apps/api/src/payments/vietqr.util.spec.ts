import { buildVietQrPayload, crc16, toTransferContent } from './vietqr.util';

describe('vietqr', () => {
  it('computes CRC-16/CCITT-FALSE', () => {
    // Standard check value for "123456789".
    expect(crc16('123456789')).toBe('29B1');
  });

  it('normalises transfer content to bank-safe ASCII', () => {
    expect(toTransferContent('DK-12345-67890')).toBe('DK 12345 67890');
    expect(toTransferContent('Đặt trước áo đấu')).toBe('DAT TRUOC AO DAU');
    expect(toTransferContent('x'.repeat(40))).toHaveLength(25);
  });

  it('builds an EMVCo payload with bank, account, amount, content and CRC', () => {
    const payload = buildVietQrPayload({
      bankBin: '970436',
      accountNumber: '0123456789',
      amount: 420000,
      content: 'DK-12345-67890',
    });

    expect(payload.startsWith('000201010212')).toBe(true);
    expect(payload).toContain(
      '38540010A00000072701240006970436011001234567890208QRIBFTTA',
    );
    expect(payload).toContain('5303704');
    expect(payload).toContain('5406420000');
    expect(payload).toContain('5802VN');
    expect(payload).toContain('62180814DK 12345 67890');
    const body = payload.slice(0, -4);
    expect(body.endsWith('6304')).toBe(true);
    expect(payload.slice(-4)).toBe(crc16(body));
  });
});
