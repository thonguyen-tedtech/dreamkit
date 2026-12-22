import { ApiProperty } from '@nestjs/swagger';

export class UploadImageResponseDto {
  @ApiProperty({ example: 'uploads/a3f1c2e4-1234-4a5b-8c9d-abcdef123456.webp' })
  key: string;

  @ApiProperty({
    example:
      'https://dreamkit-assets.s3.ap-southeast-1.amazonaws.com/uploads/a3f1c2e4-1234-4a5b-8c9d-abcdef123456.webp',
  })
  url: string;
}
