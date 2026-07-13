import {
  BadRequestException,
  ConflictException,
  NotFoundException,
} from '@nestjs/common';
import { getModelToken } from '@nestjs/mongoose';
import { Test, TestingModule } from '@nestjs/testing';
import { DiscountCodeStatus } from '../common/enums/discount-code-status.enum';
import { CreateDiscountCodeDto } from './dto/create-discount-code.dto';
import { DiscountCode } from './entities/discount-code.entity';
import { DiscountCodesService } from './discount-codes.service';

describe('DiscountCodesService', () => {
  let service: DiscountCodesService;

  const createDto: CreateDiscountCodeDto = {
    code: 'summer10',
    percent: 10,
    description: 'Summer 2026 promo',
    minOrderTotal: 200_000,
  };

  const savedDiscountCode = {
    _id: 'discount-1',
    code: 'SUMMER10',
    percent: 10,
    description: 'Summer 2026 promo',
    minOrderTotal: 200_000,
    status: DiscountCodeStatus.Active,
  };

  const mockDiscountCodeModel = Object.assign(
    jest.fn().mockImplementation((dto: Record<string, unknown>) => ({
      ...dto,
      save: jest.fn().mockResolvedValue({ ...savedDiscountCode, ...dto }),
    })),
    {
      findOne: jest.fn(),
      find: jest.fn(),
      findById: jest.fn(),
      findByIdAndUpdate: jest.fn(),
      findByIdAndDelete: jest.fn(),
      countDocuments: jest.fn(),
    },
  );

  beforeEach(async () => {
    jest.clearAllMocks();

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        DiscountCodesService,
        {
          provide: getModelToken(DiscountCode.name),
          useValue: mockDiscountCodeModel,
        },
      ],
    }).compile();

    service = module.get(DiscountCodesService);
  });

  describe('create', () => {
    it('normalizes the code to uppercase and defaults status to active', async () => {
      mockDiscountCodeModel.findOne.mockReturnValue({
        exec: jest.fn().mockResolvedValue(null),
      });

      const result = await service.create(createDto);

      expect(mockDiscountCodeModel).toHaveBeenCalledWith(
        expect.objectContaining({
          code: 'SUMMER10',
          status: DiscountCodeStatus.Active,
        }),
      );
      expect(result.code).toBe('SUMMER10');
    });

    it('throws ConflictException for a case-insensitive duplicate code', async () => {
      mockDiscountCodeModel.findOne.mockReturnValue({
        exec: jest.fn().mockResolvedValue(savedDiscountCode),
      });

      await expect(service.create(createDto)).rejects.toThrow(
        ConflictException,
      );
      expect(mockDiscountCodeModel.findOne).toHaveBeenCalledWith({
        code: 'SUMMER10',
      });
    });
  });

  describe('findAll', () => {
    it('returns paginated discount codes with metadata', async () => {
      const chain = {
        sort: jest.fn().mockReturnThis(),
        skip: jest.fn().mockReturnThis(),
        limit: jest.fn().mockReturnThis(),
        exec: jest.fn().mockResolvedValue([savedDiscountCode]),
      };
      mockDiscountCodeModel.find.mockReturnValue(chain);
      mockDiscountCodeModel.countDocuments.mockReturnValue({
        exec: jest.fn().mockResolvedValue(1),
      });

      const result = await service.findAll({ page: 1, limit: 20 });

      expect(chain.skip).toHaveBeenCalledWith(0);
      expect(chain.limit).toHaveBeenCalledWith(20);
      expect(result.data).toEqual([savedDiscountCode]);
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
      mockDiscountCodeModel.find.mockReturnValue(chain);
      mockDiscountCodeModel.countDocuments.mockReturnValue({
        exec: jest.fn().mockResolvedValue(0),
      });

      const result = await service.findAll();

      expect(chain.skip).toHaveBeenCalledWith(0);
      expect(chain.limit).toHaveBeenCalledWith(20);
      expect(result.meta.totalPages).toBe(0);
    });
  });

  describe('findOne', () => {
    it('returns the discount code when id exists', async () => {
      mockDiscountCodeModel.findById.mockReturnValue({
        exec: jest.fn().mockResolvedValue(savedDiscountCode),
      });

      const result = await service.findOne('discount-1');

      expect(result).toEqual(savedDiscountCode);
    });

    it('throws NotFoundException when id does not exist', async () => {
      mockDiscountCodeModel.findById.mockReturnValue({
        exec: jest.fn().mockResolvedValue(null),
      });

      await expect(service.findOne('discount-1')).rejects.toThrow(
        NotFoundException,
      );
    });
  });

  describe('update', () => {
    it('throws NotFoundException when discount code id does not exist', async () => {
      mockDiscountCodeModel.findByIdAndUpdate.mockReturnValue({
        exec: jest.fn().mockResolvedValue(null),
      });

      await expect(
        service.update('discount-1', { percent: 20 }),
      ).rejects.toThrow(NotFoundException);
    });

    it('updates fields when id exists and no code change', async () => {
      mockDiscountCodeModel.findByIdAndUpdate.mockReturnValue({
        exec: jest.fn().mockResolvedValue({
          ...savedDiscountCode,
          percent: 20,
        }),
      });

      const result = await service.update('discount-1', { percent: 20 });

      expect(result.percent).toBe(20);
      expect(mockDiscountCodeModel.findOne).not.toHaveBeenCalled();
    });

    it('throws ConflictException when renaming to a code used by another document', async () => {
      mockDiscountCodeModel.findOne.mockReturnValue({
        exec: jest.fn().mockResolvedValue({
          _id: 'other-id',
          code: 'WINTER20',
        }),
      });

      await expect(
        service.update('discount-1', { code: 'winter20' }),
      ).rejects.toThrow(ConflictException);
      expect(mockDiscountCodeModel.findOne).toHaveBeenCalledWith({
        code: 'WINTER20',
        _id: { $ne: 'discount-1' },
      });
    });

    it('normalizes code and updates when no conflict exists', async () => {
      mockDiscountCodeModel.findOne.mockReturnValue({
        exec: jest.fn().mockResolvedValue(null),
      });
      mockDiscountCodeModel.findByIdAndUpdate.mockReturnValue({
        exec: jest.fn().mockResolvedValue({
          ...savedDiscountCode,
          code: 'WINTER20',
        }),
      });

      const result = await service.update('discount-1', { code: 'winter20' });

      expect(result.code).toBe('WINTER20');
      expect(mockDiscountCodeModel.findByIdAndUpdate).toHaveBeenCalledWith(
        'discount-1',
        expect.objectContaining({ code: 'WINTER20' }),
        { new: true },
      );
    });
  });

  describe('remove', () => {
    it('throws NotFoundException when discount code id does not exist', async () => {
      mockDiscountCodeModel.findByIdAndDelete.mockReturnValue({
        exec: jest.fn().mockResolvedValue(null),
      });

      await expect(service.remove('discount-1')).rejects.toThrow(
        NotFoundException,
      );
    });

    it('removes the discount code when id exists', async () => {
      mockDiscountCodeModel.findByIdAndDelete.mockReturnValue({
        exec: jest.fn().mockResolvedValue(savedDiscountCode),
      });

      await expect(service.remove('discount-1')).resolves.toBeUndefined();
    });
  });

  describe('resolveForCheckout', () => {
    it('returns the active discount code when order total meets the minimum', async () => {
      mockDiscountCodeModel.findOne.mockReturnValue({
        exec: jest.fn().mockResolvedValue(savedDiscountCode),
      });

      const result = await service.resolveForCheckout('summer10', 250_000);

      expect(mockDiscountCodeModel.findOne).toHaveBeenCalledWith({
        code: 'SUMMER10',
        status: DiscountCodeStatus.Active,
      });
      expect(result).toEqual(savedDiscountCode);
    });

    it('throws BadRequestException when no active code matches', async () => {
      mockDiscountCodeModel.findOne.mockReturnValue({
        exec: jest.fn().mockResolvedValue(null),
      });

      await expect(
        service.resolveForCheckout('unknown', 250_000),
      ).rejects.toThrow(BadRequestException);
    });

    it('throws BadRequestException when order total is below minOrderTotal', async () => {
      mockDiscountCodeModel.findOne.mockReturnValue({
        exec: jest.fn().mockResolvedValue(savedDiscountCode),
      });

      await expect(
        service.resolveForCheckout('summer10', 100_000),
      ).rejects.toThrow(BadRequestException);
    });
  });
});
