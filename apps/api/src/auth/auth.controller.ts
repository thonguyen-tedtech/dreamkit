import {
  Body,
  Controller,
  HttpCode,
  Post,
  Res,
  UseGuards,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import {
  ApiConflictResponse,
  ApiForbiddenResponse,
  ApiOkResponse,
  ApiOperation,
  ApiResponse,
  ApiServiceUnavailableResponse,
  ApiTags,
  ApiTooManyRequestsResponse,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { AuthGuard } from '@nestjs/passport';
import { Response } from 'express';
import { User } from '../users/entities/user.entity';
import { AuthService } from './auth.service';
import { CurrentUser } from './decorators/current-user.decorator';
import { Public } from './decorators/public.decorator';
import { LoginDto } from './dto/login.dto';
import { RegisterDto } from './dto/register.dto';
import { VerifyEmailDto } from './dto/verify-email.dto';
import { LoginTotpDto, TotpRecoveryDto } from './totp/dto/totp.dto';
import { parseExpiresInToMs } from './utils/jwt-expires.util';

@ApiTags('Auth')
@Controller('auth')
export class AuthController {
  constructor(
    private readonly authService: AuthService,
    private readonly configService: ConfigService,
  ) {}

  @Public()
  @Post('register')
  @ApiOperation({ summary: 'Self-service registration', security: [] })
  @ApiResponse({
    status: 201,
    description: 'Registered; verification email sent',
  })
  @ApiConflictResponse({ description: 'Email already in use' })
  register(@Body() registerDto: RegisterDto) {
    return this.authService.register(registerDto);
  }

  @Public()
  @Post('verify-email')
  @ApiOperation({ summary: 'Verify email with token', security: [] })
  @ApiResponse({ status: 200, description: 'Email verified successfully' })
  @ApiUnauthorizedResponse({ description: 'Invalid or expired token' })
  verifyEmail(@Body() verifyEmailDto: VerifyEmailDto) {
    return this.authService.verifyEmail(verifyEmailDto.token);
  }

  @Public()
  @UseGuards(AuthGuard('local'))
  @Post('login')
  @ApiOperation({
    summary: 'Login with email and password',
    security: [],
    description:
      'Returns JWT in body and sets HttpOnly cookie for Swagger try-it-out',
  })
  @ApiResponse({
    status: 200,
    description: 'JWT access token and user profile; sets auth cookie',
  })
  @ApiUnauthorizedResponse({ description: 'Invalid credentials' })
  @ApiForbiddenResponse({ description: 'Email not verified' })
  async login(
    @CurrentUser() user: User,
    @Body() _loginDto: LoginDto,
    @Res({ passthrough: true }) response: Response,
  ) {
    void _loginDto;
    const result = await this.authService.login(user);
    if (!result.mfaRequired) {
      this.setSessionCookie(response, result.accessToken);
    }
    return result;
  }

  @Public()
  @Post('login/totp')
  @HttpCode(200)
  @ApiOperation({
    summary: 'Second login step: authenticator code',
    security: [],
    description:
      'Exchanges the mfaToken from POST /auth/login plus a 6-digit code for a session.',
  })
  @ApiOkResponse({ description: 'JWT access token and user profile' })
  @ApiUnauthorizedResponse({ description: 'Invalid code or expired mfaToken' })
  @ApiTooManyRequestsResponse({ description: 'Too many wrong codes' })
  async loginTotp(
    @Body() dto: LoginTotpDto,
    @Res({ passthrough: true }) response: Response,
  ) {
    const result = await this.authService.completeTotpLogin(
      dto.mfaToken,
      dto.code,
    );
    this.setSessionCookie(response, result.accessToken);
    return result;
  }

  @Public()
  @Post('totp/recovery')
  @HttpCode(200)
  @ApiOperation({
    summary: 'Lost authenticator: email a reset link to TOTP_RECOVERY_EMAIL',
    security: [],
  })
  @ApiOkResponse({ description: 'Reset link sent; returns the masked address' })
  @ApiServiceUnavailableResponse({
    description: 'Recovery email not configured or could not be sent',
  })
  requestTotpReset(@Body() dto: TotpRecoveryDto) {
    return this.authService.requestTotpReset(dto.mfaToken);
  }

  private setSessionCookie(response: Response, accessToken: string): void {
    const cookieName = this.configService.get<string>(
      'JWT_COOKIE_NAME',
      'access_token',
    );
    const sameSite = this.configService.get<string>(
      'JWT_COOKIE_SAME_SITE',
      'lax',
    );

    response.cookie(cookieName, accessToken, {
      httpOnly: true,
      secure:
        this.configService.get<string>('JWT_COOKIE_SECURE', 'false') === 'true',
      sameSite: sameSite as 'lax' | 'strict' | 'none',
      maxAge: parseExpiresInToMs(
        this.configService.get<string>('JWT_EXPIRES_IN', '1d'),
      ),
    });
  }
}
