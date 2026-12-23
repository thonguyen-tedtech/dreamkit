import { Throttle } from '@nestjs/throttler';
import {
  Controller,
  Get,
  Post,
  Body,
  Patch,
  Param,
  Delete,
  UseGuards,
  ParseUUIDPipe,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiCookieAuth,
  ApiCreatedResponse,
  ApiForbiddenResponse,
  ApiNoContentResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { Public } from '../auth/decorators/public.decorator';
import { Roles } from '../auth/decorators/roles.decorator';
import { OptionalJwtAuthGuard } from '../auth/guards/optional-jwt-auth.guard';
import { UserRole } from '../common/enums/user-role.enum';
import { BEARER_AUTH_SCHEME, COOKIE_AUTH_SCHEME } from '../swagger';
import { User } from '../users/entities/user.entity';
import { OrdersService } from './orders.service';
import { CreateOrderDto } from './dto/create-order.dto';
import { UpdateOrderDto } from './dto/update-order.dto';

@ApiTags('Orders')
@ApiBearerAuth(BEARER_AUTH_SCHEME)
@ApiCookieAuth(COOKIE_AUTH_SCHEME)
@Controller('orders')
export class OrdersController {
  constructor(private readonly ordersService: OrdersService) {}

  // Fake orders hold stock and notify admins.
  @Throttle({ default: { limit: 10, ttl: 10 * 60_000 } })
  @Public()
  @UseGuards(OptionalJwtAuthGuard)
  @Post()
  @ApiOperation({
    summary: 'Create order (guest or member)',
    description:
      'Optional JWT: with a valid token the order is linked to that account; without one it is a guest order requiring name + phone.',
    security: [],
  })
  @ApiCreatedResponse({ description: 'Order created' })
  create(@Body() createOrderDto: CreateOrderDto, @CurrentUser() user?: User) {
    return this.ordersService.create(createOrderDto, user);
  }

  // Order code guessing.
  @Throttle({ default: { limit: 30, ttl: 60_000 } })
  @Public()
  @Get('track/:hash')
  @ApiOperation({ summary: 'Track order by tracking reference', security: [] })
  @ApiOkResponse({ description: 'Order details' })
  @ApiNotFoundResponse({ description: 'No order matches the given hash' })
  trackByHash(@Param('hash') hash: string) {
    return this.ordersService.findByHash(hash);
  }

  @Get()
  @ApiOperation({ summary: 'List orders (member: own orders, admin: all)' })
  @ApiOkResponse({ description: 'Order list' })
  @ApiUnauthorizedResponse({ description: 'Missing or invalid JWT' })
  findAll(@CurrentUser() user: User) {
    return this.ordersService.findAll(user);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get order by id (member: own order, admin: any)' })
  @ApiOkResponse({ description: 'Order details' })
  @ApiUnauthorizedResponse({ description: 'Missing or invalid JWT' })
  @ApiNotFoundResponse({
    description: 'Not found, or belongs to a different account',
  })
  findOne(@Param('id', ParseUUIDPipe) id: string, @CurrentUser() user: User) {
    return this.ordersService.findOne(id, user);
  }

  @Roles(UserRole.Admin)
  @Patch(':id')
  @ApiOperation({ summary: 'Update order status (admin)' })
  @ApiOkResponse({ description: 'Updated order' })
  @ApiUnauthorizedResponse({ description: 'Missing or invalid JWT' })
  @ApiForbiddenResponse({ description: 'Admin role required' })
  update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() updateOrderDto: UpdateOrderDto,
  ) {
    return this.ordersService.update(id, updateOrderDto);
  }

  @Roles(UserRole.Admin)
  @Delete(':id')
  @ApiOperation({ summary: 'Delete order (admin)' })
  @ApiNoContentResponse({ description: 'Order deleted' })
  @ApiUnauthorizedResponse({ description: 'Missing or invalid JWT' })
  @ApiForbiddenResponse({ description: 'Admin role required' })
  remove(@Param('id', ParseUUIDPipe) id: string) {
    return this.ordersService.remove(id);
  }
}
