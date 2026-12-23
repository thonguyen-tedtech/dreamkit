import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { PaginatedResult } from '../common/interfaces/paginated-result.interface';
import { toPaginatedResult } from '../common/pagination.util';
import { CreateContactDto } from './dto/create-contact.dto';
import {
  DEFAULT_CONTACT_LIMIT,
  DEFAULT_CONTACT_PAGE,
  ListContactsQueryDto,
} from './dto/list-contacts-query.dto';
import { UpdateContactStatusDto } from './dto/update-contact-status.dto';
import { Contact } from './entities/contact.entity';
import { PushNotificationsService } from '../notifications/push-notifications.service';

@Injectable()
export class ContactsService {
  constructor(
    @InjectRepository(Contact)
    private readonly contactRepository: Repository<Contact>,
    private readonly pushNotifications: PushNotificationsService,
  ) {}

  async create(createContactDto: CreateContactDto): Promise<Contact> {
    const contact = await this.contactRepository.save(
      this.contactRepository.create(createContactDto),
    );

    const message = contact.message.replace(/\s+/g, ' ').trim();
    void this.pushNotifications.notifyAdmins({
      title: `Liên hệ mới · ${contact.name}`,
      body: [
        contact.phone ?? contact.email,
        message.length > 90 ? `${message.slice(0, 90)}…` : message,
      ].join(' · '),
      url: '/contacts/',
      tag: `contact-${contact.id}`,
    });

    return contact;
  }

  async findAll(
    query: ListContactsQueryDto = {},
  ): Promise<PaginatedResult<Contact>> {
    const page = query.page ?? DEFAULT_CONTACT_PAGE;
    const limit = query.limit ?? DEFAULT_CONTACT_LIMIT;

    const [data, total] = await this.contactRepository.findAndCount({
      order: { createdAt: 'DESC' },
      skip: (page - 1) * limit,
      take: limit,
    });

    return toPaginatedResult(data, total, page, limit);
  }

  async findOne(id: string): Promise<Contact> {
    const contact = await this.contactRepository.findOneBy({ id });

    if (!contact) {
      throw new NotFoundException(`Contact with id "${id}" not found`);
    }

    return contact;
  }

  async updateStatus(
    id: string,
    updateContactStatusDto: UpdateContactStatusDto,
  ): Promise<Contact> {
    const contact = await this.findOne(id);
    contact.status = updateContactStatusDto.status;
    return this.contactRepository.save(contact);
  }
}
