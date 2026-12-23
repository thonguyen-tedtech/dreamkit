import { Module } from '@nestjs/common';
import { BankTransferService } from './bank-transfer.service';

@Module({
  providers: [BankTransferService],
  exports: [BankTransferService],
})
export class PaymentsModule {}
