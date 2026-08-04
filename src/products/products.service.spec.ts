import { BadRequestException, NotFoundException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { getModelToken } from '@nestjs/mongoose';
import { Test, TestingModule } from '@nestjs/testing';
import { Types } from 'mongoose';
import { ProductType } from '../common/enums/product-type.enum';
import { RedisService } from '../redis/redis.service';
import { CreateProductDto } from './dto/create-product.dto';
import { CollectionImage } from './entities/collection-image.entity';
import { ProductImage } from './entities/product-image.entity';
import { Product } from './entities/product.entity';
import { ProductsService } from './products.service';

const withToJSON = <T extends object>(doc: T) => ({
  ...doc,
  toJSON: () => ({ ...doc }),
});

describe('ProductsService', () => {
  let service: ProductsService;

  const createDto: CreateProductDto = {
    name: 'Test Product',
    price: 210_000,
    category: 'Set quần áo bóng đá',
    colors: ['green'],
    primaryColor: 'green',
    image: '/uploads/test.jpg',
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
      _id: savedProduct._id,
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

  const mockProductImageModel = {
    find: jest.fn(),
    deleteMany: jest
      .fn()
      .mockReturnValue({ exec: jest.fn().mockResolvedValue(undefined) }),
    insertMany: jest.fn().mockResolvedValue([]),
  };

  const mockCollectionImageModel = {
    find: jest.fn(),
    deleteMany: jest
      .fn()
      .mockReturnValue({ exec: jest.fn().mockResolvedValue(undefined) }),
    insertMany: jest.fn().mockResolvedValue([]),
  };

  const mockRedisService = {
    getJson: jest.fn(),
    mgetJson: jest.fn(),
    setJson: jest.fn().mockResolvedValue(undefined),
    del: jest.fn().mockResolvedValue(undefined),
    deleteByPrefix: jest.fn().mockResolvedValue(undefined),
  };

  const mockConfigService = {
    get: jest.fn().mockReturnValue('300'),
  };

  beforeEach(async () => {
    jest.clearAllMocks();
    mockProductImageModel.deleteMany.mockReturnValue({
      exec: jest.fn().mockResolvedValue(undefined),
    });
    mockCollectionImageModel.deleteMany.mockReturnValue({
      exec: jest.fn().mockResolvedValue(undefined),
    });
    mockRedisService.getJson.mockResolvedValue(null);
    mockRedisService.mgetJson.mockImplementation((keys: string[]) =>
      Promise.resolve(keys.map(() => null)),
    );
    mockRedisService.setJson.mockResolvedValue(undefined);
    mockRedisService.del.mockResolvedValue(undefined);
    mockRedisService.deleteByPrefix.mockResolvedValue(undefined);
    mockConfigService.get.mockReturnValue('300');

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        ProductsService,
        {
          provide: getModelToken(Product.name),
          useValue: mockProductModel,
        },
        {
          provide: getModelToken(ProductImage.name),
          useValue: mockProductImageModel,
        },
        {
          provide: getModelToken(CollectionImage.name),
          useValue: mockCollectionImageModel,
        },
        {
          provide: RedisService,
          useValue: mockRedisService,
        },
        {
          provide: ConfigService,
          useValue: mockConfigService,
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

    it('passes collectionName through to the product model', async () => {
      await service.create({
        ...createDto,
        collectionName: 'Storm Collection',
      });

      expect(mockProductModel).toHaveBeenCalledWith(
        expect.objectContaining({ collectionName: 'Storm Collection' }),
      );
    });

    it('creates collection images when collectionImages are provided', async () => {
      await service.create({
        ...createDto,
        collectionImages: [
          { url: '/uploads/storm-1.jpg', color: 'green', position: 0 },
          { url: '/uploads/storm-2.jpg', color: 'black' },
        ],
      });

      expect(mockCollectionImageModel.deleteMany).toHaveBeenCalledWith({
        product: savedProduct._id,
      });
      expect(mockCollectionImageModel.insertMany).toHaveBeenCalledWith([
        {
          product: savedProduct._id,
          url: '/uploads/storm-1.jpg',
          color: 'green',
          position: 0,
        },
        {
          product: savedProduct._id,
          url: '/uploads/storm-2.jpg',
          color: 'black',
          position: 1,
        },
      ]);
    });

    it('does not touch collection images when none are provided', async () => {
      await service.create(createDto);

      expect(mockCollectionImageModel.deleteMany).not.toHaveBeenCalled();
      expect(mockCollectionImageModel.insertMany).not.toHaveBeenCalled();
    });

    it('creates product images when images are provided', async () => {
      await service.create({
        ...createDto,
        images: [
          { url: '/uploads/green-1.jpg', color: 'green', position: 0 },
          { url: '/uploads/black-1.jpg', color: 'black' },
        ],
      });

      expect(mockProductImageModel.deleteMany).toHaveBeenCalledWith({
        product: savedProduct._id,
      });
      expect(mockProductImageModel.insertMany).toHaveBeenCalledWith([
        {
          product: savedProduct._id,
          url: '/uploads/green-1.jpg',
          color: 'green',
          position: 0,
        },
        {
          product: savedProduct._id,
          url: '/uploads/black-1.jpg',
          color: 'black',
          position: 1,
        },
      ]);
    });

    it('does not touch product images when none are provided', async () => {
      await service.create(createDto);

      expect(mockProductImageModel.deleteMany).not.toHaveBeenCalled();
      expect(mockProductImageModel.insertMany).not.toHaveBeenCalled();
    });

    it('invalidates the list cache after creating a product', async () => {
      await service.create(createDto);

      expect(mockRedisService.deleteByPrefix).toHaveBeenCalledWith(
        'products:list:',
      );
    });

    it('persists isPreOrder and a future preOrderAvailableDate', async () => {
      const futureDate = new Date(Date.now() + 86_400_000).toISOString();

      await service.create({
        ...createDto,
        isPreOrder: true,
        preOrderAvailableDate: futureDate,
      });

      expect(mockProductModel).toHaveBeenCalledWith(
        expect.objectContaining({
          isPreOrder: true,
          preOrderAvailableDate: futureDate,
        }),
      );
    });

    it('throws BadRequestException when isPreOrder is true and preOrderAvailableDate is missing', async () => {
      await expect(
        service.create({ ...createDto, isPreOrder: true }),
      ).rejects.toThrow(BadRequestException);

      expect(mockProductModel).not.toHaveBeenCalled();
    });

    it('throws BadRequestException when preOrderAvailableDate is not in the future', async () => {
      const pastDate = new Date(Date.now() - 86_400_000).toISOString();

      await expect(
        service.create({
          ...createDto,
          isPreOrder: true,
          preOrderAvailableDate: pastDate,
        }),
      ).rejects.toThrow(BadRequestException);

      expect(mockProductModel).not.toHaveBeenCalled();
    });
  });

  describe('findAll', () => {
    it('returns paginated products with metadata', async () => {
      const chain = {
        sort: jest.fn().mockReturnThis(),
        skip: jest.fn().mockReturnThis(),
        limit: jest.fn().mockReturnThis(),
        exec: jest.fn().mockResolvedValue([withToJSON(savedProduct)]),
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

    it('returns the cached result without querying the database on a cache hit', async () => {
      const cached = {
        data: [savedProduct],
        meta: { page: 1, limit: 20, total: 1, totalPages: 1 },
      };
      mockRedisService.getJson.mockResolvedValue(cached);

      const result = await service.findAll({ page: 1, limit: 20 });

      expect(mockRedisService.getJson).toHaveBeenCalledWith(
        'products:list:1:20',
      );
      expect(mockProductModel.find).not.toHaveBeenCalled();
      expect(result).toEqual(cached);
    });

    it('caches the result after querying the database', async () => {
      const chain = {
        sort: jest.fn().mockReturnThis(),
        skip: jest.fn().mockReturnThis(),
        limit: jest.fn().mockReturnThis(),
        exec: jest.fn().mockResolvedValue([withToJSON(savedProduct)]),
      };
      mockProductModel.find.mockReturnValue(chain);
      mockProductModel.countDocuments.mockReturnValue({
        exec: jest.fn().mockResolvedValue(1),
      });

      await service.findAll({ page: 1, limit: 20 });

      expect(mockRedisService.setJson).toHaveBeenCalledWith(
        'products:list:1:20',
        {
          data: [savedProduct],
          meta: { page: 1, limit: 20, total: 1, totalPages: 1 },
        },
        300,
      );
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

      expect(mockRedisService.deleteByPrefix).not.toHaveBeenCalled();
      expect(mockRedisService.del).not.toHaveBeenCalled();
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

    it('replaces product images when images are provided', async () => {
      mockProductModel.findByIdAndUpdate.mockReturnValue({
        exec: jest.fn().mockResolvedValue(savedProduct),
      });

      await service.update('507f1f77bcf86cd799439011', {
        images: [{ url: '/uploads/new.jpg', color: 'red', position: 0 }],
      });

      expect(mockProductImageModel.deleteMany).toHaveBeenCalledWith({
        product: savedProduct._id,
      });
      expect(mockProductImageModel.insertMany).toHaveBeenCalledWith([
        {
          product: savedProduct._id,
          url: '/uploads/new.jpg',
          color: 'red',
          position: 0,
        },
      ]);
    });

    it('does not touch product images when images are not provided', async () => {
      mockProductModel.findByIdAndUpdate.mockReturnValue({
        exec: jest.fn().mockResolvedValue(savedProduct),
      });

      await service.update('507f1f77bcf86cd799439011', { name: 'Updated' });

      expect(mockProductImageModel.deleteMany).not.toHaveBeenCalled();
      expect(mockProductImageModel.insertMany).not.toHaveBeenCalled();
    });

    it('replaces collection images when collectionImages are provided', async () => {
      mockProductModel.findByIdAndUpdate.mockReturnValue({
        exec: jest.fn().mockResolvedValue(savedProduct),
      });

      await service.update('507f1f77bcf86cd799439011', {
        collectionImages: [
          { url: '/uploads/collection-new.jpg', color: 'red', position: 0 },
        ],
      });

      expect(mockCollectionImageModel.deleteMany).toHaveBeenCalledWith({
        product: savedProduct._id,
      });
      expect(mockCollectionImageModel.insertMany).toHaveBeenCalledWith([
        {
          product: savedProduct._id,
          url: '/uploads/collection-new.jpg',
          color: 'red',
          position: 0,
        },
      ]);
    });

    it('does not touch collection images when collectionImages are not provided', async () => {
      mockProductModel.findByIdAndUpdate.mockReturnValue({
        exec: jest.fn().mockResolvedValue(savedProduct),
      });

      await service.update('507f1f77bcf86cd799439011', { name: 'Updated' });

      expect(mockCollectionImageModel.deleteMany).not.toHaveBeenCalled();
      expect(mockCollectionImageModel.insertMany).not.toHaveBeenCalled();
    });

    it('invalidates the list cache, product image cache, and collection image cache', async () => {
      mockProductModel.findByIdAndUpdate.mockReturnValue({
        exec: jest.fn().mockResolvedValue(savedProduct),
      });

      await service.update('507f1f77bcf86cd799439011', { name: 'Updated' });

      expect(mockRedisService.deleteByPrefix).toHaveBeenCalledWith(
        'products:list:',
      );
      expect(mockRedisService.del).toHaveBeenCalledWith(
        'products:images:507f1f77bcf86cd799439011',
      );
      expect(mockRedisService.del).toHaveBeenCalledWith(
        'products:collectionImages:507f1f77bcf86cd799439011',
      );
    });

    it('does not query the existing document when the patch does not touch pre-order fields', async () => {
      mockProductModel.findByIdAndUpdate.mockReturnValue({
        exec: jest.fn().mockResolvedValue(savedProduct),
      });

      await service.update('507f1f77bcf86cd799439011', { name: 'Updated' });

      expect(mockProductModel.findById).not.toHaveBeenCalled();
    });

    it('throws BadRequestException when the patch sets isPreOrder true and neither the patch nor the existing document has a preOrderAvailableDate', async () => {
      mockProductModel.findById.mockReturnValue({
        exec: jest
          .fn()
          .mockResolvedValue({ ...savedProduct, isPreOrder: false }),
      });

      await expect(
        service.update('507f1f77bcf86cd799439011', { isPreOrder: true }),
      ).rejects.toThrow(BadRequestException);

      expect(mockProductModel.findByIdAndUpdate).not.toHaveBeenCalled();
    });

    it('throws BadRequestException when patching only preOrderAvailableDate to a past date on an already-pre-order product', async () => {
      const futureDate = new Date(Date.now() + 86_400_000);
      mockProductModel.findById.mockReturnValue({
        exec: jest.fn().mockResolvedValue({
          ...savedProduct,
          isPreOrder: true,
          preOrderAvailableDate: futureDate,
        }),
      });
      const pastDate = new Date(Date.now() - 86_400_000).toISOString();

      await expect(
        service.update('507f1f77bcf86cd799439011', {
          preOrderAvailableDate: pastDate,
        }),
      ).rejects.toThrow(BadRequestException);

      expect(mockProductModel.findByIdAndUpdate).not.toHaveBeenCalled();
    });

    it('allows disabling isPreOrder regardless of date state', async () => {
      mockProductModel.findById.mockReturnValue({
        exec: jest.fn().mockResolvedValue({
          ...savedProduct,
          isPreOrder: true,
          preOrderAvailableDate: new Date(Date.now() - 86_400_000),
        }),
      });
      mockProductModel.findByIdAndUpdate.mockReturnValue({
        exec: jest
          .fn()
          .mockResolvedValue({ ...savedProduct, isPreOrder: false }),
      });

      const result = await service.update('507f1f77bcf86cd799439011', {
        isPreOrder: false,
      });

      expect(result.isPreOrder).toBe(false);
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

      expect(mockRedisService.deleteByPrefix).not.toHaveBeenCalled();
      expect(mockRedisService.del).not.toHaveBeenCalled();
    });

    it('removes product when id exists', async () => {
      mockProductModel.findByIdAndDelete.mockReturnValue({
        exec: jest.fn().mockResolvedValue(savedProduct),
      });

      await expect(
        service.remove('507f1f77bcf86cd799439011'),
      ).resolves.toBeUndefined();
      expect(mockProductImageModel.deleteMany).toHaveBeenCalledWith({
        product: new Types.ObjectId('507f1f77bcf86cd799439011'),
      });
      expect(mockCollectionImageModel.deleteMany).toHaveBeenCalledWith({
        product: new Types.ObjectId('507f1f77bcf86cd799439011'),
      });
    });

    it('invalidates the list cache, product image cache, and collection image cache', async () => {
      mockProductModel.findByIdAndDelete.mockReturnValue({
        exec: jest.fn().mockResolvedValue(savedProduct),
      });

      await service.remove('507f1f77bcf86cd799439011');

      expect(mockRedisService.deleteByPrefix).toHaveBeenCalledWith(
        'products:list:',
      );
      expect(mockRedisService.del).toHaveBeenCalledWith(
        'products:images:507f1f77bcf86cd799439011',
      );
      expect(mockRedisService.del).toHaveBeenCalledWith(
        'products:collectionImages:507f1f77bcf86cd799439011',
      );
    });
  });

  describe('findImagesByProduct', () => {
    it('returns images sorted by position', async () => {
      const image = { url: '/uploads/a.jpg', color: 'green', position: 0 };
      const chain = {
        sort: jest.fn().mockReturnThis(),
        exec: jest.fn().mockResolvedValue([withToJSON(image)]),
      };
      mockProductImageModel.find.mockReturnValue(chain);

      const result = await service.findImagesByProduct(
        '507f1f77bcf86cd799439011',
      );

      expect(mockProductImageModel.find).toHaveBeenCalledWith({
        product: new Types.ObjectId('507f1f77bcf86cd799439011'),
      });
      expect(chain.sort).toHaveBeenCalledWith({ position: 1 });
      expect(result).toEqual([image]);
    });

    it('returns cached images without querying the database', async () => {
      const cachedImages = [
        { url: '/uploads/cached.jpg', color: 'blue', position: 0 },
      ];
      mockRedisService.getJson.mockResolvedValue(cachedImages);

      const result = await service.findImagesByProduct(
        '507f1f77bcf86cd799439011',
      );

      expect(mockRedisService.getJson).toHaveBeenCalledWith(
        'products:images:507f1f77bcf86cd799439011',
      );
      expect(mockProductImageModel.find).not.toHaveBeenCalled();
      expect(result).toEqual(cachedImages);
    });

    it('caches images after querying the database', async () => {
      const image = { url: '/uploads/a.jpg', color: 'green', position: 0 };
      const chain = {
        sort: jest.fn().mockReturnThis(),
        exec: jest.fn().mockResolvedValue([withToJSON(image)]),
      };
      mockProductImageModel.find.mockReturnValue(chain);

      await service.findImagesByProduct('507f1f77bcf86cd799439011');

      expect(mockRedisService.setJson).toHaveBeenCalledWith(
        'products:images:507f1f77bcf86cd799439011',
        [image],
        300,
      );
    });
  });

  describe('findImagesByProducts', () => {
    const productIdA = '507f1f77bcf86cd799439011';
    const productIdB = '507f1f77bcf86cd799439012';

    it('groups images by product id when nothing is cached', async () => {
      const images = [
        {
          product: new Types.ObjectId(productIdA),
          url: '/uploads/a1.jpg',
          color: 'green',
        },
        {
          product: new Types.ObjectId(productIdA),
          url: '/uploads/a2.jpg',
          color: 'black',
        },
        {
          product: new Types.ObjectId(productIdB),
          url: '/uploads/b1.jpg',
          color: 'red',
        },
      ].map(withToJSON);
      const chain = {
        sort: jest.fn().mockReturnThis(),
        exec: jest.fn().mockResolvedValue(images),
      };
      mockProductImageModel.find.mockReturnValue(chain);

      const result = await service.findImagesByProducts([
        productIdA,
        productIdB,
      ]);

      expect(mockProductImageModel.find).toHaveBeenCalledWith({
        product: {
          $in: [new Types.ObjectId(productIdA), new Types.ObjectId(productIdB)],
        },
      });
      expect(result.get(productIdA)).toEqual([
        images[0].toJSON(),
        images[1].toJSON(),
      ]);
      expect(result.get(productIdB)).toEqual([images[2].toJSON()]);
      expect(mockRedisService.setJson).toHaveBeenCalledWith(
        'products:images:507f1f77bcf86cd799439011',
        expect.any(Array),
        300,
      );
    });

    it('returns an empty map when no ids are given', async () => {
      const result = await service.findImagesByProducts([]);

      expect(result.size).toBe(0);
      expect(mockRedisService.mgetJson).not.toHaveBeenCalled();
    });

    it('uses cached images and only queries the database for missing ids', async () => {
      const cachedImages = [
        { url: '/uploads/cached.jpg', color: 'blue', position: 0 },
      ];
      mockRedisService.mgetJson.mockResolvedValue([cachedImages, null]);

      const freshImage = withToJSON({
        product: new Types.ObjectId(productIdB),
        url: '/uploads/b1.jpg',
        color: 'red',
      });
      const chain = {
        sort: jest.fn().mockReturnThis(),
        exec: jest.fn().mockResolvedValue([freshImage]),
      };
      mockProductImageModel.find.mockReturnValue(chain);

      const result = await service.findImagesByProducts([
        productIdA,
        productIdB,
      ]);

      expect(mockProductImageModel.find).toHaveBeenCalledWith({
        product: { $in: [new Types.ObjectId(productIdB)] },
      });
      expect(result.get(productIdA)).toEqual(cachedImages);
      expect(result.get(productIdB)).toEqual([freshImage.toJSON()]);
    });
  });

  describe('findCollectionImagesByProduct', () => {
    it('returns collection images sorted by position', async () => {
      const image = {
        url: '/uploads/storm-1.jpg',
        color: 'green',
        position: 0,
      };
      const chain = {
        sort: jest.fn().mockReturnThis(),
        exec: jest.fn().mockResolvedValue([withToJSON(image)]),
      };
      mockCollectionImageModel.find.mockReturnValue(chain);

      const result = await service.findCollectionImagesByProduct(
        '507f1f77bcf86cd799439011',
      );

      expect(mockCollectionImageModel.find).toHaveBeenCalledWith({
        product: new Types.ObjectId('507f1f77bcf86cd799439011'),
      });
      expect(chain.sort).toHaveBeenCalledWith({ position: 1 });
      expect(result).toEqual([image]);
    });

    it('returns cached collection images without querying the database', async () => {
      const cachedImages = [
        { url: '/uploads/cached.jpg', color: 'blue', position: 0 },
      ];
      mockRedisService.getJson.mockResolvedValue(cachedImages);

      const result = await service.findCollectionImagesByProduct(
        '507f1f77bcf86cd799439011',
      );

      expect(mockRedisService.getJson).toHaveBeenCalledWith(
        'products:collectionImages:507f1f77bcf86cd799439011',
      );
      expect(mockCollectionImageModel.find).not.toHaveBeenCalled();
      expect(result).toEqual(cachedImages);
    });
  });

  describe('findCollectionImagesByProducts', () => {
    const productIdA = '507f1f77bcf86cd799439011';
    const productIdB = '507f1f77bcf86cd799439012';

    it('groups collection images by product id when nothing is cached', async () => {
      const images = [
        {
          product: new Types.ObjectId(productIdA),
          url: '/uploads/a1.jpg',
          color: 'green',
        },
        {
          product: new Types.ObjectId(productIdB),
          url: '/uploads/b1.jpg',
          color: 'red',
        },
      ].map(withToJSON);
      const chain = {
        sort: jest.fn().mockReturnThis(),
        exec: jest.fn().mockResolvedValue(images),
      };
      mockCollectionImageModel.find.mockReturnValue(chain);

      const result = await service.findCollectionImagesByProducts([
        productIdA,
        productIdB,
      ]);

      expect(mockCollectionImageModel.find).toHaveBeenCalledWith({
        product: {
          $in: [new Types.ObjectId(productIdA), new Types.ObjectId(productIdB)],
        },
      });
      expect(result.get(productIdA)).toEqual([images[0].toJSON()]);
      expect(result.get(productIdB)).toEqual([images[1].toJSON()]);
    });

    it('returns an empty map when no ids are given', async () => {
      const result = await service.findCollectionImagesByProducts([]);

      expect(result.size).toBe(0);
      expect(mockRedisService.mgetJson).not.toHaveBeenCalled();
    });
  });
});
