import { ApiProperty } from '@nestjs/swagger';
import { IsEmail, IsNotEmpty, IsString, MinLength } from 'class-validator';

export class RegisterDto {
  @ApiProperty({ example: 'user@example.com' })
  @IsEmail()
  email: string;

  @ApiProperty({ example: 'Jane User' })
  @IsString()
  @IsNotEmpty()
  name: string;

  @ApiProperty({ example: 'secret123', minLength: 6, format: 'password' })
  @IsString()
  @MinLength(6)
  password: string;

  @ApiProperty({ example: '1 Main St' })
  @IsString()
  @IsNotEmpty()
  address: string;

  @ApiProperty({ example: '555-0100' })
  @IsString()
  @IsNotEmpty()
  phone: string;
}
