import { ApiProperty } from '@nestjs/swagger';

export class UploadImageResponseDto {
  @ApiProperty({ example: 'a3f1c2e4-1234-4a5b-8c9d-abcdef123456.jpg' })
  filename: string;

  @ApiProperty({ example: '/uploads/a3f1c2e4-1234-4a5b-8c9d-abcdef123456.jpg' })
  url: string;
}
