import { NotFoundException } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { ContactStatus } from '../common/enums/contact-status.enum';
import { PushNotificationsService } from '../notifications/push-notifications.service';
import { ContactsService } from './contacts.service';
import { CreateContactDto } from './dto/create-contact.dto';
import { Contact } from './entities/contact.entity';

const CONTACT_ID = '3f6c2a4e-8b1d-4c7a-9e2f-1a5b6c7d8e9f';

describe('ContactsService', () => {
  let service: ContactsService;

  const createDto: CreateContactDto = {
    name: 'Jane Doe',
    email: 'jane.doe@example.com',
    message: 'Hi, do you have this jersey in size M?',
  };

  const savedContact = {
    id: CONTACT_ID,
    ...createDto,
    status: ContactStatus.Unread,
  };

  const mockContactRepository = {
    create: jest.fn((dto: CreateContactDto) => ({ ...dto })),
    save: jest.fn(),
    findAndCount: jest.fn(),
    findOneBy: jest.fn(),
    find: jest.fn(),
  };

  beforeEach(async () => {
    jest.clearAllMocks();
    mockContactRepository.save.mockImplementation((entity: object) =>
      Promise.resolve({ ...savedContact, ...entity }),
    );

    mockPushNotifications.notifyAdmins.mockClear();

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        ContactsService,
        {
          provide: getRepositoryToken(Contact),
          useValue: mockContactRepository,
        },
        { provide: PushNotificationsService, useValue: mockPushNotifications },
      ],
    }).compile();

    service = module.get(ContactsService);
  });

  const mockPushNotifications = { notifyAdmins: jest.fn() };

  describe('create', () => {
    it('notifies admins about the new contact', async () => {
      await service.create(createDto);

      expect(mockPushNotifications.notifyAdmins).toHaveBeenCalledWith(
        expect.objectContaining({
          title: `Liên hệ mới · ${savedContact.name}`,
          url: '/contacts/',
        }),
      );
    });

    it('saves a contact with default unread status', async () => {
      const result = await service.create(createDto);

      expect(mockContactRepository.create).toHaveBeenCalledWith(createDto);
      expect(result).toEqual(savedContact);
    });
  });

  describe('findAll', () => {
    it('returns paginated contacts with metadata', async () => {
      mockContactRepository.findAndCount.mockResolvedValue([[savedContact], 1]);

      const result = await service.findAll({ page: 1, limit: 20 });

      expect(mockContactRepository.findAndCount).toHaveBeenCalledWith({
        order: { createdAt: 'DESC' },
        skip: 0,
        take: 20,
      });
      expect(result.data).toEqual([savedContact]);
      expect(result.meta).toEqual({
        page: 1,
        limit: 20,
        total: 1,
        totalPages: 1,
      });
    });

    it('uses default pagination when query is empty', async () => {
      mockContactRepository.findAndCount.mockResolvedValue([[], 0]);

      const result = await service.findAll();

      expect(mockContactRepository.findAndCount).toHaveBeenCalledWith(
        expect.objectContaining({ skip: 0, take: 20 }),
      );
      expect(result.meta.totalPages).toBe(0);
    });
  });

  describe('findOne', () => {
    it('returns the contact when it exists', async () => {
      mockContactRepository.findOneBy.mockResolvedValue(savedContact);

      const result = await service.findOne(CONTACT_ID);

      expect(mockContactRepository.findOneBy).toHaveBeenCalledWith({
        id: CONTACT_ID,
      });
      expect(result).toEqual(savedContact);
    });

    it('throws NotFoundException when the contact does not exist', async () => {
      mockContactRepository.findOneBy.mockResolvedValue(null);

      await expect(service.findOne(CONTACT_ID)).rejects.toThrow(
        NotFoundException,
      );
    });
  });

  describe('updateStatus', () => {
    it('updates status to read', async () => {
      mockContactRepository.findOneBy.mockResolvedValue({ ...savedContact });

      const result = await service.updateStatus(CONTACT_ID, {
        status: ContactStatus.Read,
      });

      expect(mockContactRepository.save).toHaveBeenCalledWith(
        expect.objectContaining({ id: CONTACT_ID, status: ContactStatus.Read }),
      );
      expect(result.status).toBe(ContactStatus.Read);
    });

    it('is idempotent when the contact is already read', async () => {
      mockContactRepository.findOneBy.mockResolvedValue({
        ...savedContact,
        status: ContactStatus.Read,
      });

      const result = await service.updateStatus(CONTACT_ID, {
        status: ContactStatus.Read,
      });

      expect(result.status).toBe(ContactStatus.Read);
    });

    it('throws NotFoundException when the contact does not exist', async () => {
      mockContactRepository.findOneBy.mockResolvedValue(null);

      await expect(
        service.updateStatus(CONTACT_ID, { status: ContactStatus.Read }),
      ).rejects.toThrow(NotFoundException);
      expect(mockContactRepository.save).not.toHaveBeenCalled();
    });
  });

  describe('importContacts', () => {
    const legacy = {
      name: 'FC Karp team',
      email: 'lead-84332566341@dreamkit.vn',
      phone: '84332566341',
      message: 'Số lượng dự kiến: 10 – 20 bộ',
      status: ContactStatus.Unread,
      createdAt: '2026-11-13T11:12:17.368Z',
    };

    it('keeps the sent date and status and notifies nobody', async () => {
      mockContactRepository.find.mockResolvedValue([]);

      const result = await service.importContacts([legacy]);

      expect(result).toEqual({ imported: 1, skipped: 0 });
      const sentAt = new Date('2026-11-13T11:12:17.368Z');
      expect(mockContactRepository.save).toHaveBeenCalledWith([
        expect.objectContaining({
          email: legacy.email,
          status: ContactStatus.Unread,
          createdAt: sentAt,
          updatedAt: sentAt,
        }),
      ]);
      expect(mockPushNotifications.notifyAdmins).not.toHaveBeenCalled();
    });

    it('skips a message already here, so a re-run adds nothing twice', async () => {
      mockContactRepository.find.mockResolvedValue([
        {
          email: 'LEAD-84332566341@dreamkit.vn',
          createdAt: new Date(legacy.createdAt),
        },
      ]);

      const result = await service.importContacts([
        legacy,
        { ...legacy, createdAt: '2026-11-13T11:12:23.286Z' },
      ]);

      expect(result).toEqual({ imported: 1, skipped: 1 });
      expect(mockContactRepository.save).toHaveBeenCalledWith([
        expect.objectContaining({
          createdAt: new Date('2026-11-13T11:12:23.286Z'),
        }),
      ]);
    });
  });
});
