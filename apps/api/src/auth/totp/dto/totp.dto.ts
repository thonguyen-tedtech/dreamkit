import { ApiProperty } from '@nestjs/swagger';
import { IsJWT, IsNotEmpty, IsString, Length, Matches } from 'class-validator';

export class TotpCodeDto {
  @ApiProperty({ example: '123456', description: '6-digit authenticator code' })
  @IsString()
  @Matches(/^\s*\d{3}\s?\d{3}\s*$/, { message: 'code must be 6 digits' })
  code: string;
}

export class LoginTotpDto extends TotpCodeDto {
  @ApiProperty({ description: 'mfaToken returned by POST /auth/login' })
  @IsJWT()
  mfaToken: string;
}

export class TotpRecoveryDto {
  @ApiProperty({ description: 'mfaToken returned by POST /auth/login' })
  @IsJWT()
  mfaToken: string;
}

export class TotpResetDto {
  @ApiProperty({ description: 'Token from the reset email link' })
  @IsString()
  @IsNotEmpty()
  @Length(43, 43)
  token: string;
}
