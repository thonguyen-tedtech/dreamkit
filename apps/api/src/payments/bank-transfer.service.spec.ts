import { ConfigService } from '@nestjs/config';
import { BankTransferService } from './bank-transfer.service';

const BANK = {
  BANK_BIN: '970436',
  BANK_NAME: 'Vietcombank',
  BANK_ACCOUNT_NUMBER: '0123456789',
  BANK_ACCOUNT_NAME: 'CONG TY DREAMKIT',
};

const build = (config: Record<string, string>) =>
  new BankTransferService({
    get: (key: string) => config[key],
  } as unknown as ConfigService);

describe('BankTransferService', () => {
  it('is disabled when any bank setting is missing', () => {
    const service = build({ ...BANK, BANK_ACCOUNT_NAME: '' });
    expect(service.isConfigured()).toBe(false);
    expect(
      service.instructionsFor({ hash: 'DK-1', totalAmount: 1 }),
    ).toBeNull();
  });

  it('rejects a malformed BIN at boot', () => {
    expect(() => build({ ...BANK, BANK_BIN: 'VCB' })).toThrow('BANK_BIN');
  });

  it('returns transfer instructions with a QR payload for the order', () => {
    const service = build(BANK);
    const result = service.instructionsFor({
      hash: 'DK-12345-67890',
      totalAmount: 420000,
    });

    expect(result).toMatchObject({
      bankName: 'Vietcombank',
      accountNumber: '0123456789',
      accountName: 'CONG TY DREAMKIT',
      amount: 420000,
      transferContent: 'DK 12345 67890',
    });
    expect(result?.qrPayload).toContain('5406420000');
  });
});
