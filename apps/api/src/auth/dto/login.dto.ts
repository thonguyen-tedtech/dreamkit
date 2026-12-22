import { ApiProperty } from '@nestjs/swagger';
import { IsEmail, IsNotEmpty, IsString } from 'class-validator';

export class LoginDto {
  @ApiProperty({ example: 'admin@dreamkit.local' })
  @IsEmail()
  email: string;

  @ApiProperty({ example: 'admin1234', format: 'password' })
  @IsString()
  @IsNotEmpty()
  password: string;
}
