import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { In, Repository } from 'typeorm';
import { ContactStatus } from '../common/enums/contact-status.enum';
import { PaginatedResult } from '../common/interfaces/paginated-result.interface';
import { toPaginatedResult } from '../common/pagination.util';
import { CreateContactDto } from './dto/create-contact.dto';
import { ImportContactDto } from './dto/import-contact.dto';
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

  /**
   * Carries messages over from the old system with their own status and
   * date, without notifying anyone. A message already here (same email and
   * same sent time) is skipped, so a re-run adds only what is missing.
   */
  async importContacts(
    dtos: ImportContactDto[],
  ): Promise<{ imported: number; skipped: number }> {
    const keyOf = (email: string, sentAt: Date) =>
      `${email.toLowerCase()}|${sentAt.getTime()}`;

    const existing = await this.contactRepository.find({
      select: { email: true, createdAt: true },
      where: { createdAt: In(dtos.map((dto) => new Date(dto.createdAt))) },
    });
    const seen = new Set(
      existing.map((contact) => keyOf(contact.email, contact.createdAt)),
    );

    const fresh: Contact[] = [];
    for (const dto of dtos) {
      const createdAt = new Date(dto.createdAt);
      const key = keyOf(dto.email, createdAt);
      if (seen.has(key)) continue;
      seen.add(key);
      fresh.push(
        this.contactRepository.create({
          name: dto.name,
          email: dto.email,
          phone: dto.phone ?? null,
          message: dto.message,
          status: dto.status ?? ContactStatus.Unread,
          createdAt,
          updatedAt: dto.updatedAt ? new Date(dto.updatedAt) : createdAt,
        }),
      );
    }

    if (fresh.length) {
      await this.contactRepository.save(fresh);
    }

    return { imported: fresh.length, skipped: dtos.length - fresh.length };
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
