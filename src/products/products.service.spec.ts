import { NotFoundException } from '@nestjs/common';
import { getModelToken } from '@nestjs/mongoose';
import { Test, TestingModule } from '@nestjs/testing';
import { ProductCollar } from '../common/enums/product-collar.enum';
import { ProductType } from '../common/enums/product-type.enum';
import { CreateProductDto } from './dto/create-product.dto';
import { Product } from './entities/product.entity';
import { ProductsService } from './products.service';

describe('ProductsService', () => {
  let service: ProductsService;

  const createDto: CreateProductDto = {
    name: 'Test Product',
    price: 210_000,
    category: 'Set quần áo bóng đá',
    colors: ['green'],
    primaryColor: 'green',
    image: '/uploads/test.jpg',
    collar: ProductCollar.Regular,
    type: ProductType.Set,
    stock: 10,
  };

  const savedProduct = {
    _id: '507f1f77bcf86cd799439011',
    ...createDto,
    isNew: false,
  };

  const mockProductModel = Object.assign(
    jest.fn().mockImplementation((dto: CreateProductDto) => ({
      ...dto,
      save: jest.fn().mockResolvedValue(savedProduct),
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
        ProductsService,
        {
          provide: getModelToken(Product.name),
          useValue: mockProductModel,
        },
      ],
    }).compile();

    service = module.get(ProductsService);
  });

  describe('create', () => {
    it('creates a product', async () => {
      const result = await service.create(createDto);

      expect(result).toEqual(savedProduct);
    });
  });

  describe('findAll', () => {
    it('returns paginated products with metadata', async () => {
      const chain = {
        sort: jest.fn().mockReturnThis(),
        skip: jest.fn().mockReturnThis(),
        limit: jest.fn().mockReturnThis(),
        exec: jest.fn().mockResolvedValue([savedProduct]),
      };
      mockProductModel.find.mockReturnValue(chain);
      mockProductModel.countDocuments.mockReturnValue({
        exec: jest.fn().mockResolvedValue(1),
      });

      const result = await service.findAll({ page: 1, limit: 20 });

      expect(chain.skip).toHaveBeenCalledWith(0);
      expect(chain.limit).toHaveBeenCalledWith(20);
      expect(result.data).toEqual([savedProduct]);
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
      mockProductModel.find.mockReturnValue(chain);
      mockProductModel.countDocuments.mockReturnValue({
        exec: jest.fn().mockResolvedValue(0),
      });

      const result = await service.findAll();

      expect(chain.skip).toHaveBeenCalledWith(0);
      expect(chain.limit).toHaveBeenCalledWith(20);
      expect(result.meta.totalPages).toBe(0);
    });
  });

  describe('findOne', () => {
    it('returns product when id exists', async () => {
      mockProductModel.findById.mockReturnValue({
        exec: jest.fn().mockResolvedValue(savedProduct),
      });

      const result = await service.findOne('507f1f77bcf86cd799439011');

      expect(result).toEqual(savedProduct);
    });

    it('throws NotFoundException when id does not exist', async () => {
      mockProductModel.findById.mockReturnValue({
        exec: jest.fn().mockResolvedValue(null),
      });

      await expect(service.findOne('507f1f77bcf86cd799439011')).rejects.toThrow(
        NotFoundException,
      );
    });
  });

  describe('update', () => {
    it('throws NotFoundException when product id does not exist', async () => {
      mockProductModel.findByIdAndUpdate.mockReturnValue({
        exec: jest.fn().mockResolvedValue(null),
      });

      await expect(
        service.update('507f1f77bcf86cd799439011', { name: 'Updated' }),
      ).rejects.toThrow(NotFoundException);
    });

    it('updates product when id exists', async () => {
      mockProductModel.findByIdAndUpdate.mockReturnValue({
        exec: jest.fn().mockResolvedValue({ ...savedProduct, name: 'Updated' }),
      });

      const result = await service.update('507f1f77bcf86cd799439011', {
        name: 'Updated',
      });

      expect(result.name).toBe('Updated');
    });
  });

  describe('remove', () => {
    it('throws NotFoundException when product id does not exist', async () => {
      mockProductModel.findByIdAndDelete.mockReturnValue({
        exec: jest.fn().mockResolvedValue(null),
      });

      await expect(service.remove('507f1f77bcf86cd799439011')).rejects.toThrow(
        NotFoundException,
      );
    });

    it('removes product when id exists', async () => {
      mockProductModel.findByIdAndDelete.mockReturnValue({
        exec: jest.fn().mockResolvedValue(savedProduct),
      });

      await expect(
        service.remove('507f1f77bcf86cd799439011'),
      ).resolves.toBeUndefined();
    });
  });
});
