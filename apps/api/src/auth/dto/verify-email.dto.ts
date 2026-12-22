import { ApiProperty } from '@nestjs/swagger';
import { IsNotEmpty, IsString } from 'class-validator';

export class VerifyEmailDto {
  @ApiProperty({ example: 'abc123verificationtoken' })
  @IsString()
  @IsNotEmpty()
  token: string;
}
