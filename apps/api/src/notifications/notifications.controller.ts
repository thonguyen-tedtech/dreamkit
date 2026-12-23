import {
  Body,
  Controller,
  Delete,
  Get,
  Headers,
  HttpCode,
  HttpStatus,
  Post,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiCookieAuth,
  ApiForbiddenResponse,
  ApiOkResponse,
  ApiOperation,
  ApiServiceUnavailableResponse,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { Roles } from '../auth/decorators/roles.decorator';
import { UserRole } from '../common/enums/user-role.enum';
import { BEARER_AUTH_SCHEME, COOKIE_AUTH_SCHEME } from '../swagger';
import { User } from '../users/entities/user.entity';
import {
  CreatePushSubscriptionDto,
  DeletePushSubscriptionDto,
} from './dto/create-push-subscription.dto';
import { PushNotificationsService } from './push-notifications.service';

@Roles(UserRole.Admin)
@ApiTags('Notifications')
@ApiBearerAuth(BEARER_AUTH_SCHEME)
@ApiCookieAuth(COOKIE_AUTH_SCHEME)
@ApiUnauthorizedResponse({ description: 'Missing or invalid JWT' })
@ApiForbiddenResponse({ description: 'Admin role required' })
@ApiServiceUnavailableResponse({ description: 'VAPID keys not configured' })
@Controller('notifications')
export class NotificationsController {
  constructor(private readonly pushNotifications: PushNotificationsService) {}

  @Get('vapid-public-key')
  @ApiOperation({ summary: 'VAPID public key for PushManager.subscribe' })
  @ApiOkResponse({ schema: { example: { publicKey: 'BExampleKey...' } } })
  getPublicKey() {
    return { publicKey: this.pushNotifications.getPublicKey() };
  }

  @Post('subscriptions')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({
    summary: 'Register this browser for new order/contact notifications',
  })
  async subscribe(
    @CurrentUser() user: User,
    @Body() dto: CreatePushSubscriptionDto,
    @Headers('user-agent') userAgent?: string,
  ): Promise<void> {
    await this.pushNotifications.subscribe(user, dto, userAgent);
  }

  @Delete('subscriptions')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Stop notifications for this browser' })
  async unsubscribe(
    @CurrentUser() user: User,
    @Body() dto: DeletePushSubscriptionDto,
  ): Promise<void> {
    await this.pushNotifications.unsubscribe(user, dto.endpoint);
  }

  @Post('test')
  @ApiOperation({ summary: "Send a test notification to the caller's devices" })
  @ApiOkResponse({ schema: { example: { delivered: 1 } } })
  async sendTest(@CurrentUser() user: User) {
    return { delivered: await this.pushNotifications.sendTest(user) };
  }
}
