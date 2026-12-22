import {
  BadRequestException,
  ConflictException,
  NotFoundException,
} from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { Not } from 'typeorm';
import { DiscountCodeStatus } from '../common/enums/discount-code-status.enum';
import { DiscountCodesService } from './discount-codes.service';
import { CreateDiscountCodeDto } from './dto/create-discount-code.dto';
import { DiscountCode } from './entities/discount-code.entity';

const DISCOUNT_ID = '3f6c2a4e-8b1d-4c7a-9e2f-1a5b6c7d8e9f';

describe('DiscountCodesService', () => {
  let service: DiscountCodesService;

  const createDto: CreateDiscountCodeDto = {
    code: 'summer10',
    percent: 10,
    description: 'Summer 2026 promo',
    minOrderTotal: 200_000,
  };

  const savedDiscountCode = {
    id: DISCOUNT_ID,
    code: 'SUMMER10',
    percent: 10,
    description: 'Summer 2026 promo',
    minOrderTotal: 200_000,
    status: DiscountCodeStatus.Active,
  };

  const mockDiscountCodeRepository = {
    create: jest.fn((dto: Record<string, unknown>) => ({ ...dto })),
    save: jest.fn(),
    findOneBy: jest.fn(),
    findAndCount: jest.fn(),
    delete: jest.fn(),
  };

  beforeEach(async () => {
    jest.clearAllMocks();
    mockDiscountCodeRepository.findOneBy.mockReset();
    mockDiscountCodeRepository.save.mockImplementation(
      (entity: Record<string, unknown>) =>
        Promise.resolve({ ...savedDiscountCode, ...entity }),
    );

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        DiscountCodesService,
        {
          provide: getRepositoryToken(DiscountCode),
          useValue: mockDiscountCodeRepository,
        },
      ],
    }).compile();

    service = module.get(DiscountCodesService);
  });

  describe('create', () => {
    it('normalizes the code to uppercase and defaults status to active', async () => {
      mockDiscountCodeRepository.findOneBy.mockResolvedValue(null);

      const result = await service.create(createDto);

      expect(mockDiscountCodeRepository.findOneBy).toHaveBeenCalledWith({
        code: 'SUMMER10',
      });
      expect(mockDiscountCodeRepository.create).toHaveBeenCalledWith(
        expect.objectContaining({
          code: 'SUMMER10',
          status: DiscountCodeStatus.Active,
        }),
      );
      expect(result.code).toBe('SUMMER10');
      expect(result.status).toBe(DiscountCodeStatus.Active);
    });

    it('throws ConflictException for a case-insensitive duplicate code', async () => {
      mockDiscountCodeRepository.findOneBy.mockResolvedValue(savedDiscountCode);

      await expect(
        service.create({ ...createDto, code: 'Summer10' }),
      ).rejects.toThrow(ConflictException);
      expect(mockDiscountCodeRepository.save).not.toHaveBeenCalled();
    });
  });

  describe('findAll', () => {
    it('returns paginated discount codes with metadata', async () => {
      mockDiscountCodeRepository.findAndCount.mockResolvedValue([
        [savedDiscountCode],
        1,
      ]);

      const result = await service.findAll({ page: 1, limit: 20 });

      expect(mockDiscountCodeRepository.findAndCount).toHaveBeenCalledWith({
        order: { createdAt: 'DESC' },
        skip: 0,
        take: 20,
      });
      expect(result.data).toEqual([savedDiscountCode]);
      expect(result.meta).toEqual({
        page: 1,
        limit: 20,
        total: 1,
        totalPages: 1,
      });
    });

    it('uses default pagination when query is empty', async () => {
      mockDiscountCodeRepository.findAndCount.mockResolvedValue([[], 0]);

      const result = await service.findAll();

      expect(mockDiscountCodeRepository.findAndCount).toHaveBeenCalledWith(
        expect.objectContaining({ skip: 0, take: 20 }),
      );
      expect(result.meta.totalPages).toBe(0);
    });
  });

  describe('findOne', () => {
    it('returns the discount code when id exists', async () => {
      mockDiscountCodeRepository.findOneBy.mockResolvedValue(savedDiscountCode);

      const result = await service.findOne(DISCOUNT_ID);

      expect(result).toEqual(savedDiscountCode);
    });

    it('throws NotFoundException when id does not exist', async () => {
      mockDiscountCodeRepository.findOneBy.mockResolvedValue(null);

      await expect(service.findOne(DISCOUNT_ID)).rejects.toThrow(
        NotFoundException,
      );
    });
  });

  describe('update', () => {
    it('throws NotFoundException when discount code id does not exist', async () => {
      mockDiscountCodeRepository.findOneBy.mockResolvedValue(null);

      await expect(
        service.update(DISCOUNT_ID, { percent: 20 }),
      ).rejects.toThrow(NotFoundException);
      expect(mockDiscountCodeRepository.save).not.toHaveBeenCalled();
    });

    it('updates fields when id exists and no code change', async () => {
      mockDiscountCodeRepository.findOneBy.mockResolvedValue({
        ...savedDiscountCode,
      });

      const result = await service.update(DISCOUNT_ID, { percent: 20 });

      expect(result.percent).toBe(20);
      // Only the by-id lookup ran — no code-conflict query.
      expect(mockDiscountCodeRepository.findOneBy).toHaveBeenCalledTimes(1);
      expect(mockDiscountCodeRepository.findOneBy).toHaveBeenCalledWith({
        id: DISCOUNT_ID,
      });
    });

    it('throws ConflictException when renaming to a code used by another record', async () => {
      mockDiscountCodeRepository.findOneBy.mockResolvedValueOnce({
        id: 'other-id',
        code: 'WINTER20',
      });

      await expect(
        service.update(DISCOUNT_ID, { code: 'winter20' }),
      ).rejects.toThrow(ConflictException);
      expect(mockDiscountCodeRepository.findOneBy).toHaveBeenCalledWith({
        code: 'WINTER20',
        id: Not(DISCOUNT_ID),
      });
    });

    it('normalizes code and updates when no conflict exists', async () => {
      mockDiscountCodeRepository.findOneBy
        .mockResolvedValueOnce(null)
        .mockResolvedValueOnce({ ...savedDiscountCode });

      const result = await service.update(DISCOUNT_ID, { code: 'winter20' });

      expect(result.code).toBe('WINTER20');
      expect(mockDiscountCodeRepository.save).toHaveBeenCalledWith(
        expect.objectContaining({ id: DISCOUNT_ID, code: 'WINTER20' }),
      );
    });
  });

  describe('remove', () => {
    it('throws NotFoundException when discount code id does not exist', async () => {
      mockDiscountCodeRepository.delete.mockResolvedValue({ affected: 0 });

      await expect(service.remove(DISCOUNT_ID)).rejects.toThrow(
        NotFoundException,
      );
    });

    it('removes the discount code when id exists', async () => {
      mockDiscountCodeRepository.delete.mockResolvedValue({ affected: 1 });

      await expect(service.remove(DISCOUNT_ID)).resolves.toBeUndefined();
      expect(mockDiscountCodeRepository.delete).toHaveBeenCalledWith({
        id: DISCOUNT_ID,
      });
    });
  });

  describe('resolveForCheckout', () => {
    it('returns the active discount code when order total meets the minimum', async () => {
      mockDiscountCodeRepository.findOneBy.mockResolvedValue(savedDiscountCode);

      const result = await service.resolveForCheckout('summer10', 250_000);

      expect(mockDiscountCodeRepository.findOneBy).toHaveBeenCalledWith({
        code: 'SUMMER10',
        status: DiscountCodeStatus.Active,
      });
      expect(result).toEqual(savedDiscountCode);
    });

    it('throws BadRequestException when no active code matches', async () => {
      mockDiscountCodeRepository.findOneBy.mockResolvedValue(null);

      await expect(
        service.resolveForCheckout('unknown', 250_000),
      ).rejects.toThrow(BadRequestException);
    });

    it('throws BadRequestException when order total is below minOrderTotal', async () => {
      mockDiscountCodeRepository.findOneBy.mockResolvedValue(savedDiscountCode);

      await expect(
        service.resolveForCheckout('summer10', 100_000),
      ).rejects.toThrow(BadRequestException);
    });
  });
});
