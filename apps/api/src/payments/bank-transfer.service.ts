import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { buildVietQrPayload, toTransferContent } from './vietqr.util';

export interface BankTransferInstructions {
  bankName: string;
  accountNumber: string;
  accountName: string;
  amount: number;
  /** Text the customer must put in the transfer so it can be matched to the order. */
  transferContent: string;
  /** VietQR payload; render it as a QR code. */
  qrPayload: string;
}

interface BankAccount {
  bin: string;
  bankName: string;
  accountNumber: string;
  accountName: string;
}

/**
 * Bank account that receives transfers (BANK_BIN, BANK_NAME,
 * BANK_ACCOUNT_NUMBER, BANK_ACCOUNT_NAME) and the per-order VietQR
 * instructions built from it.
 */
@Injectable()
export class BankTransferService {
  private readonly logger = new Logger(BankTransferService.name);
  private readonly account: BankAccount | null;

  constructor(configService: ConfigService) {
    const read = (key: string) => configService.get<string>(key)?.trim() ?? '';
    const account = {
      bin: read('BANK_BIN'),
      bankName: read('BANK_NAME'),
      accountNumber: read('BANK_ACCOUNT_NUMBER'),
      accountName: read('BANK_ACCOUNT_NAME'),
    };

    const configured = Object.values(account).every(Boolean);
    if (configured && !/^\d{6}$/.test(account.bin)) {
      throw new Error('BANK_BIN must be the 6-digit NAPAS bank BIN');
    }
    this.account = configured ? account : null;

    if (!configured) {
      this.logger.warn(
        'Bank transfer is not configured (BANK_* variables); pre-orders are disabled.',
      );
    }
  }

  isConfigured(): boolean {
    return this.account !== null;
  }

  instructionsFor(order: {
    hash: string;
    totalAmount: number;
  }): BankTransferInstructions | null {
    if (!this.account) {
      return null;
    }

    const transferContent = toTransferContent(order.hash);
    return {
      bankName: this.account.bankName,
      accountNumber: this.account.accountNumber,
      accountName: this.account.accountName,
      amount: Math.round(order.totalAmount),
      transferContent,
      qrPayload: buildVietQrPayload({
        bankBin: this.account.bin,
        accountNumber: this.account.accountNumber,
        amount: order.totalAmount,
        content: transferContent,
      }),
    };
  }
}
