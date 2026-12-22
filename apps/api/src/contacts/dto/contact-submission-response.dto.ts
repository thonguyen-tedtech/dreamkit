import { ApiProperty } from '@nestjs/swagger';

export class ContactSubmissionResponseDto {
  @ApiProperty({ example: '3f6c2a4e-8b1d-4c7a-9e2f-1a5b6c7d8e9f' })
  id: string;

  @ApiProperty({ example: '2026-07-09T12:00:00.000Z' })
  createdAt: Date;
}
