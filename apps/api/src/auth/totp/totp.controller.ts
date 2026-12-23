import { Throttle } from '@nestjs/throttler';
import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Post,
} from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiBearerAuth,
  ApiCookieAuth,
  ApiForbiddenResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { UserRole } from '../../common/enums/user-role.enum';
import { BEARER_AUTH_SCHEME, COOKIE_AUTH_SCHEME } from '../../swagger';
import { User } from '../../users/entities/user.entity';
import { CurrentUser } from '../decorators/current-user.decorator';
import { Public } from '../decorators/public.decorator';
import { Roles } from '../decorators/roles.decorator';
import { TotpCodeDto, TotpResetDto } from './dto/totp.dto';
import { TotpService } from './totp.service';

/** Admin settings for the authenticator-app second factor. */
@Roles(UserRole.Admin)
@ApiTags('Auth: two-factor')
@ApiBearerAuth(BEARER_AUTH_SCHEME)
@ApiCookieAuth(COOKIE_AUTH_SCHEME)
@ApiUnauthorizedResponse({ description: 'Missing or invalid JWT' })
@ApiForbiddenResponse({ description: 'Admin role required' })
@Controller('auth/totp')
export class TotpController {
  constructor(private readonly totpService: TotpService) {}

  @Get()
  @ApiOperation({ summary: 'Two-factor status of the signed-in admin' })
  @ApiOkResponse({
    description: '{ enabled, enabledAt, recoveryConfigured, available }',
  })
  status(@CurrentUser() user: User) {
    return this.totpService.status(user.id);
  }

  @Post('setup')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Start setup: new secret + otpauth URL for the QR code',
  })
  @ApiOkResponse({ description: '{ secret, otpauthUrl }' })
  @ApiBadRequestResponse({ description: 'Already enabled' })
  setup(@CurrentUser() user: User) {
    return this.totpService.startSetup(user);
  }

  @Post('enable')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Finish setup with a code from the app' })
  @ApiBadRequestResponse({ description: 'Invalid code or setup not started' })
  enable(@CurrentUser() user: User, @Body() dto: TotpCodeDto) {
    return this.totpService.confirmSetup(user, dto.code);
  }

  @Post('disable')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Turn two-factor off (needs a current code)' })
  disable(@CurrentUser() user: User, @Body() dto: TotpCodeDto) {
    return this.totpService.disable(user, dto.code);
  }

  // Token guessing.
  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  @Public()
  @Post('reset')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Turn two-factor off with the emailed reset link token',
    security: [],
  })
  @ApiOkResponse({ description: '{ email } of the account that was reset' })
  @ApiBadRequestResponse({ description: 'Invalid or expired link' })
  reset(@Body() dto: TotpResetDto) {
    return this.totpService.resetWithToken(dto.token);
  }
}
