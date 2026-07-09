import { ApiProperty } from '@nestjs/swagger';

export class ContactSubmissionResponseDto {
  @ApiProperty({ example: '507f1f77bcf86cd799439011' })
  id: string;

  @ApiProperty({ example: '2026-07-09T12:00:00.000Z' })
  createdAt: Date;
}
