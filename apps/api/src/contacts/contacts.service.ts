import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { PaginatedResult } from '../common/interfaces/paginated-result.interface';
import { CreateContactDto } from './dto/create-contact.dto';
import {
  DEFAULT_CONTACT_LIMIT,
  DEFAULT_CONTACT_PAGE,
  ListContactsQueryDto,
} from './dto/list-contacts-query.dto';
import { UpdateContactStatusDto } from './dto/update-contact-status.dto';
import { Contact, ContactDocument } from './entities/contact.entity';

@Injectable()
export class ContactsService {
  constructor(
    @InjectModel(Contact.name)
    private readonly contactModel: Model<ContactDocument>,
  ) {}

  async create(createContactDto: CreateContactDto): Promise<ContactDocument> {
    const contact = new this.contactModel(createContactDto);
    return contact.save();
  }

  async findAll(
    query: ListContactsQueryDto = {},
  ): Promise<PaginatedResult<ContactDocument>> {
    const page = query.page ?? DEFAULT_CONTACT_PAGE;
    const limit = query.limit ?? DEFAULT_CONTACT_LIMIT;
    const skip = (page - 1) * limit;

    const [data, total] = await Promise.all([
      this.contactModel
        .find()
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit)
        .exec(),
      this.contactModel.countDocuments().exec(),
    ]);

    return {
      data,
      meta: {
        page,
        limit,
        total,
        totalPages: total === 0 ? 0 : Math.ceil(total / limit),
      },
    };
  }

  async findOne(id: string): Promise<ContactDocument> {
    const contact = await this.contactModel.findById(id).exec();

    if (!contact) {
      throw new NotFoundException(`Contact with id "${id}" not found`);
    }

    return contact;
  }

  async updateStatus(
    id: string,
    updateContactStatusDto: UpdateContactStatusDto,
  ): Promise<ContactDocument> {
    const contact = await this.contactModel
      .findByIdAndUpdate(
        id,
        { status: updateContactStatusDto.status },
        { new: true },
      )
      .exec();

    if (!contact) {
      throw new NotFoundException(`Contact with id "${id}" not found`);
    }

    return contact;
  }
}
