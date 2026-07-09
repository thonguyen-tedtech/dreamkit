import { NotFoundException } from '@nestjs/common';
import { getModelToken } from '@nestjs/mongoose';
import { Test, TestingModule } from '@nestjs/testing';
import { ContactStatus } from '../common/enums/contact-status.enum';
import { ContactsService } from './contacts.service';
import { CreateContactDto } from './dto/create-contact.dto';
import { Contact } from './entities/contact.entity';

describe('ContactsService', () => {
  let service: ContactsService;

  const createDto: CreateContactDto = {
    name: 'Jane Doe',
    email: 'jane.doe@example.com',
    message: 'Hi, do you have this jersey in size M?',
  };

  const savedContact = {
    _id: '507f1f77bcf86cd799439011',
    ...createDto,
    status: ContactStatus.Unread,
  };

  const mockContactModel = Object.assign(
    jest.fn().mockImplementation((dto: CreateContactDto) => ({
      ...dto,
      save: jest.fn().mockResolvedValue(savedContact),
    })),
    {
      find: jest.fn(),
      findById: jest.fn(),
      findByIdAndUpdate: jest.fn(),
      countDocuments: jest.fn(),
    },
  );

  beforeEach(async () => {
    jest.clearAllMocks();

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        ContactsService,
        {
          provide: getModelToken(Contact.name),
          useValue: mockContactModel,
        },
      ],
    }).compile();

    service = module.get(ContactsService);
  });

  describe('create', () => {
    it('saves a contact with default unread status', async () => {
      const result = await service.create(createDto);

      expect(result).toEqual(savedContact);
    });
  });

  describe('findAll', () => {
    it('returns paginated contacts with metadata', async () => {
      const chain = {
        sort: jest.fn().mockReturnThis(),
        skip: jest.fn().mockReturnThis(),
        limit: jest.fn().mockReturnThis(),
        exec: jest.fn().mockResolvedValue([savedContact]),
      };
      mockContactModel.find.mockReturnValue(chain);
      mockContactModel.countDocuments.mockReturnValue({
        exec: jest.fn().mockResolvedValue(1),
      });

      const result = await service.findAll({ page: 1, limit: 20 });

      expect(chain.sort).toHaveBeenCalledWith({ createdAt: -1 });
      expect(chain.skip).toHaveBeenCalledWith(0);
      expect(chain.limit).toHaveBeenCalledWith(20);
      expect(result.data).toEqual([savedContact]);
      expect(result.meta).toEqual({
        page: 1,
        limit: 20,
        total: 1,
        totalPages: 1,
      });
    });

    it('uses default pagination when query is empty', async () => {
      const chain = {
        sort: jest.fn().mockReturnThis(),
        skip: jest.fn().mockReturnThis(),
        limit: jest.fn().mockReturnThis(),
        exec: jest.fn().mockResolvedValue([]),
      };
      mockContactModel.find.mockReturnValue(chain);
      mockContactModel.countDocuments.mockReturnValue({
        exec: jest.fn().mockResolvedValue(0),
      });

      const result = await service.findAll();

      expect(chain.skip).toHaveBeenCalledWith(0);
      expect(chain.limit).toHaveBeenCalledWith(20);
      expect(result.meta.totalPages).toBe(0);
    });
  });

  describe('findOne', () => {
    it('returns the contact when it exists', async () => {
      mockContactModel.findById.mockReturnValue({
        exec: jest.fn().mockResolvedValue(savedContact),
      });

      const result = await service.findOne('507f1f77bcf86cd799439011');

      expect(result).toEqual(savedContact);
    });

    it('throws NotFoundException when the contact does not exist', async () => {
      mockContactModel.findById.mockReturnValue({
        exec: jest.fn().mockResolvedValue(null),
      });

      await expect(service.findOne('507f1f77bcf86cd799439011')).rejects.toThrow(
        NotFoundException,
      );
    });
  });

  describe('updateStatus', () => {
    it('updates status to read', async () => {
      mockContactModel.findByIdAndUpdate.mockReturnValue({
        exec: jest
          .fn()
          .mockResolvedValue({ ...savedContact, status: ContactStatus.Read }),
      });

      const result = await service.updateStatus('507f1f77bcf86cd799439011', {
        status: ContactStatus.Read,
      });

      expect(mockContactModel.findByIdAndUpdate).toHaveBeenCalledWith(
        '507f1f77bcf86cd799439011',
        { status: ContactStatus.Read },
        { new: true },
      );
      expect(result.status).toBe(ContactStatus.Read);
    });

    it('is idempotent when the contact is already read', async () => {
      mockContactModel.findByIdAndUpdate.mockReturnValue({
        exec: jest
          .fn()
          .mockResolvedValue({ ...savedContact, status: ContactStatus.Read }),
      });

      const result = await service.updateStatus('507f1f77bcf86cd799439011', {
        status: ContactStatus.Read,
      });

      expect(result.status).toBe(ContactStatus.Read);
    });

    it('throws NotFoundException when the contact does not exist', async () => {
      mockContactModel.findByIdAndUpdate.mockReturnValue({
        exec: jest.fn().mockResolvedValue(null),
      });

      await expect(
        service.updateStatus('507f1f77bcf86cd799439011', {
          status: ContactStatus.Read,
        }),
      ).rejects.toThrow(NotFoundException);
    });
  });
});
