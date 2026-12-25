import { ApiProperty } from '@nestjs/swagger';

export class ContactSubmissionResponseDto {
  @ApiProperty({ example: '1234567890123456789' })
  id: string;

  @ApiProperty({ example: '2026-07-09T12:00:00.000Z' })
  createdAt: Date;
}
