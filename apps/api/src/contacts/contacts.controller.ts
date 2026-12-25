import { Throttle } from '@nestjs/throttler';
import {
  Controller,
  Get,
  Post,
  Body,
  Patch,
  Param,
  Query,
} from '@nestjs/common';
import { ParseSnowflakePipe } from '../common/snowflake';
import {
  ApiBearerAuth,
  ApiCookieAuth,
  ApiCreatedResponse,
  ApiForbiddenResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { Public } from '../auth/decorators/public.decorator';
import { Roles } from '../auth/decorators/roles.decorator';
import { UserRole } from '../common/enums/user-role.enum';
import { BEARER_AUTH_SCHEME, COOKIE_AUTH_SCHEME } from '../swagger';
import { ContactsService } from './contacts.service';
import { CreateContactDto } from './dto/create-contact.dto';
import { ImportContactsDto } from './dto/import-contact.dto';
import { ContactSubmissionResponseDto } from './dto/contact-submission-response.dto';
import { ListContactsQueryDto } from './dto/list-contacts-query.dto';
import { PaginatedContactsResponseDto } from './dto/paginated-contacts-response.dto';
import { UpdateContactStatusDto } from './dto/update-contact-status.dto';

@ApiTags('Contacts')
@Controller('contacts')
export class ContactsController {
  constructor(private readonly contactsService: ContactsService) {}

  // Spam; each message notifies admins.
  @Throttle({ default: { limit: 5, ttl: 10 * 60_000 } })
  @Public()
  @Post()
  @ApiOperation({ summary: 'Submit a contact message', security: [] })
  @ApiCreatedResponse({
    description: 'Contact message received',
    type: ContactSubmissionResponseDto,
  })
  async create(
    @Body() createContactDto: CreateContactDto,
  ): Promise<ContactSubmissionResponseDto> {
    const contact = await this.contactsService.create(createContactDto);
    return {
      id: contact.id,
      createdAt: contact.createdAt,
    };
  }

  @Roles(UserRole.Admin)
  @ApiBearerAuth(BEARER_AUTH_SCHEME)
  @ApiCookieAuth(COOKIE_AUTH_SCHEME)
  @Post('import')
  @ApiOperation({
    summary: 'Import contact messages from the old system (admin)',
    description:
      "Keeps each message's status and date and sends no notifications. A message with the same phone and sent time is skipped.",
  })
  @ApiCreatedResponse({ description: 'How many were imported and skipped' })
  @ApiUnauthorizedResponse({ description: 'Missing or invalid JWT' })
  @ApiForbiddenResponse({ description: 'Admin role required' })
  importContacts(@Body() dto: ImportContactsDto) {
    return this.contactsService.importContacts(dto.contacts);
  }

  @Roles(UserRole.Admin)
  @ApiBearerAuth(BEARER_AUTH_SCHEME)
  @ApiCookieAuth(COOKIE_AUTH_SCHEME)
  @Get()
  @ApiOperation({
    summary: 'List contact messages (admin)',
    description:
      'Admin inbox list. Supports `page` (default 1) and `limit` (default 20, max 100) query params.',
  })
  @ApiOkResponse({
    description: 'Paginated contact list',
    type: PaginatedContactsResponseDto,
  })
  @ApiUnauthorizedResponse({ description: 'Missing or invalid JWT' })
  @ApiForbiddenResponse({ description: 'Admin role required' })
  findAll(@Query() query: ListContactsQueryDto) {
    return this.contactsService.findAll(query);
  }

  @Roles(UserRole.Admin)
  @ApiBearerAuth(BEARER_AUTH_SCHEME)
  @ApiCookieAuth(COOKIE_AUTH_SCHEME)
  @Get(':id')
  @ApiOperation({ summary: 'Get contact message by id (admin)' })
  @ApiOkResponse({ description: 'Contact details' })
  @ApiUnauthorizedResponse({ description: 'Missing or invalid JWT' })
  @ApiForbiddenResponse({ description: 'Admin role required' })
  findOne(@Param('id', ParseSnowflakePipe) id: string) {
    return this.contactsService.findOne(id);
  }

  @Roles(UserRole.Admin)
  @ApiBearerAuth(BEARER_AUTH_SCHEME)
  @ApiCookieAuth(COOKIE_AUTH_SCHEME)
  @Patch(':id/status')
  @ApiOperation({ summary: 'Update contact message status (admin)' })
  @ApiOkResponse({ description: 'Updated contact' })
  @ApiUnauthorizedResponse({ description: 'Missing or invalid JWT' })
  @ApiForbiddenResponse({ description: 'Admin role required' })
  updateStatus(
    @Param('id', ParseSnowflakePipe) id: string,
    @Body() updateContactStatusDto: UpdateContactStatusDto,
  ) {
    return this.contactsService.updateStatus(id, updateContactStatusDto);
  }
}
