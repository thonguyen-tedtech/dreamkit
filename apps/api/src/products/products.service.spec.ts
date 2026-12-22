import { NotFoundException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { EntityManager, In } from 'typeorm';
import { ProductType } from '../common/enums/product-type.enum';
import { RedisService } from '../redis/redis.service';
import { CreateProductDto } from './dto/create-product.dto';
import { CollectionImage } from './entities/collection-image.entity';
import { ProductImage } from './entities/product-image.entity';
import { Product } from './entities/product.entity';
import { ProductsService } from './products.service';

const PRODUCT_ID = '3f6c2a4e-8b1d-4c7a-9e2f-1a5b6c7d8e9f';
const OTHER_PRODUCT_ID = '9a8b7c6d-5e4f-4a3b-8c2d-1e0f9a8b7c6d';

const mockImageRepository = () => ({
  find: jest.fn(),
  delete: jest.fn().mockResolvedValue({ affected: 0 }),
  insert: jest.fn().mockResolvedValue({}),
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
    id: PRODUCT_ID,
    ...createDto,
    isNew: false,
  };

  const mockProductRepository = {
    create: jest.fn((dto: Record<string, unknown>) => ({ ...dto })),
    save: jest.fn(),
    findOneBy: jest.fn(),
    findAndCount: jest.fn(),
    delete: jest.fn(),
  };
  const mockProductImageRepository = mockImageRepository();
  const mockCollectionImageRepository = mockImageRepository();

  const mockRedisService = {
    getJson: jest.fn(),
    mgetJson: jest.fn(),
    setJson: jest.fn(),
    del: jest.fn(),
    deleteByPrefix: jest.fn(),
  };

  const mockConfigService = {
    get: jest.fn().mockReturnValue('300'),
  };

  beforeEach(async () => {
    jest.clearAllMocks();
    mockProductRepository.save.mockImplementation(
      (entity: Record<string, unknown>) =>
        Promise.resolve({ id: PRODUCT_ID, ...entity }),
    );
    mockProductImageRepository.delete.mockResolvedValue({ affected: 0 });
    mockCollectionImageRepository.delete.mockResolvedValue({ affected: 0 });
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
          provide: getRepositoryToken(Product),
          useValue: mockProductRepository,
        },
        {
          provide: getRepositoryToken(ProductImage),
          useValue: mockProductImageRepository,
        },
        {
          provide: getRepositoryToken(CollectionImage),
          useValue: mockCollectionImageRepository,
        },
        { provide: RedisService, useValue: mockRedisService },
        { provide: ConfigService, useValue: mockConfigService },
      ],
    }).compile();

    service = module.get(ProductsService);
  });

  describe('create', () => {
    it('creates a product', async () => {
      const result = await service.create(createDto);

      expect(result).toEqual(savedProduct);
    });

    it('passes collectionName through to the product repository', async () => {
      await service.create({
        ...createDto,
        collectionName: 'Storm Collection',
      });

      expect(mockProductRepository.create).toHaveBeenCalledWith(
        expect.objectContaining({ collectionName: 'Storm Collection' }),
      );
    });

    it('creates collection images when collectionImages are provided', async () => {
      await service.create({
        ...createDto,
        collectionImages: [
          { url: '/uploads/a.jpg', color: 'green' },
          { url: '/uploads/b.jpg', color: 'black', position: 5 },
        ],
      });

      expect(mockCollectionImageRepository.delete).toHaveBeenCalledWith({
        productId: PRODUCT_ID,
      });
      expect(mockCollectionImageRepository.insert).toHaveBeenCalledWith([
        {
          productId: PRODUCT_ID,
          url: '/uploads/a.jpg',
          color: 'green',
          position: 0,
        },
        {
          productId: PRODUCT_ID,
          url: '/uploads/b.jpg',
          color: 'black',
          position: 5,
        },
      ]);
    });

    it('does not touch collection images when none are provided', async () => {
      await service.create(createDto);

      expect(mockCollectionImageRepository.delete).not.toHaveBeenCalled();
      expect(mockCollectionImageRepository.insert).not.toHaveBeenCalled();
    });

    it('creates product images when images are provided', async () => {
      await service.create({
        ...createDto,
        images: [
          { url: '/uploads/front.jpg', color: 'green' },
          { url: '/uploads/back.jpg', color: 'green' },
        ],
      });

      expect(mockProductImageRepository.delete).toHaveBeenCalledWith({
        productId: PRODUCT_ID,
      });
      expect(mockProductImageRepository.insert).toHaveBeenCalledWith([
        {
          productId: PRODUCT_ID,
          url: '/uploads/front.jpg',
          color: 'green',
          position: 0,
        },
        {
          productId: PRODUCT_ID,
          url: '/uploads/back.jpg',
          color: 'green',
          position: 1,
        },
      ]);
    });

    it('does not touch product images when none are provided', async () => {
      await service.create(createDto);

      expect(mockProductImageRepository.delete).not.toHaveBeenCalled();
      expect(mockProductImageRepository.insert).not.toHaveBeenCalled();
    });

    it('invalidates the list cache after creating a product', async () => {
      await service.create(createDto);

      expect(mockRedisService.deleteByPrefix).toHaveBeenCalledWith(
        'products:list:',
      );
    });

    it('persists isPreOrder', async () => {
      await service.create({ ...createDto, isPreOrder: true });

      expect(mockProductRepository.create).toHaveBeenCalledWith(
        expect.objectContaining({ isPreOrder: true }),
      );
    });
  });

  describe('findAll', () => {
    it('returns paginated products with metadata', async () => {
      mockProductRepository.findAndCount.mockResolvedValue([[savedProduct], 1]);

      const result = await service.findAll({ page: 1, limit: 20 });

      expect(mockProductRepository.findAndCount).toHaveBeenCalledWith({
        order: { createdAt: 'DESC' },
        skip: 0,
        take: 20,
      });
      expect(result.data).toEqual([savedProduct]);
      expect(result.meta).toEqual({
        page: 1,
        limit: 20,
        total: 1,
        totalPages: 1,
      });
    });

    it('uses default pagination when query is empty', async () => {
      mockProductRepository.findAndCount.mockResolvedValue([[], 0]);

      const result = await service.findAll();

      expect(mockProductRepository.findAndCount).toHaveBeenCalledWith(
        expect.objectContaining({ skip: 0, take: 20 }),
      );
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
      expect(mockProductRepository.findAndCount).not.toHaveBeenCalled();
      expect(result).toEqual(cached);
    });

    it('caches the result after querying the database', async () => {
      mockProductRepository.findAndCount.mockResolvedValue([[savedProduct], 1]);

      const result = await service.findAll({ page: 2, limit: 10 });

      expect(mockRedisService.setJson).toHaveBeenCalledWith(
        'products:list:2:10',
        result,
        300,
      );
    });
  });

  describe('findOne', () => {
    it('returns product when id exists', async () => {
      mockProductRepository.findOneBy.mockResolvedValue(savedProduct);

      const result = await service.findOne(PRODUCT_ID);

      expect(mockProductRepository.findOneBy).toHaveBeenCalledWith({
        id: PRODUCT_ID,
      });
      expect(result).toEqual(savedProduct);
    });

    it('throws NotFoundException when id does not exist', async () => {
      mockProductRepository.findOneBy.mockResolvedValue(null);

      await expect(service.findOne(PRODUCT_ID)).rejects.toThrow(
        NotFoundException,
      );
    });

    it('reads through the given transaction manager', async () => {
      const txRepository = {
        findOneBy: jest.fn().mockResolvedValue(savedProduct),
      };
      const manager = {
        getRepository: jest.fn().mockReturnValue(txRepository),
      } as unknown as EntityManager;

      await service.findOne(PRODUCT_ID, manager);

      expect(txRepository.findOneBy).toHaveBeenCalledWith({ id: PRODUCT_ID });
      expect(mockProductRepository.findOneBy).not.toHaveBeenCalled();
    });
  });

  describe('update', () => {
    it('throws NotFoundException when product id does not exist', async () => {
      mockProductRepository.findOneBy.mockResolvedValue(null);

      await expect(service.update(PRODUCT_ID, { price: 1 })).rejects.toThrow(
        NotFoundException,
      );
      expect(mockProductRepository.save).not.toHaveBeenCalled();
    });

    it('updates product when id exists', async () => {
      mockProductRepository.findOneBy.mockResolvedValue({ ...savedProduct });

      const result = await service.update(PRODUCT_ID, { price: 250_000 });

      expect(mockProductRepository.save).toHaveBeenCalledWith(
        expect.objectContaining({ id: PRODUCT_ID, price: 250_000 }),
      );
      expect(result.price).toBe(250_000);
    });

    it('replaces product images when images are provided', async () => {
      mockProductRepository.findOneBy.mockResolvedValue({ ...savedProduct });

      await service.update(PRODUCT_ID, {
        images: [{ url: '/uploads/new.jpg', color: 'green' }],
      });

      expect(mockProductImageRepository.delete).toHaveBeenCalledWith({
        productId: PRODUCT_ID,
      });
      expect(mockProductImageRepository.insert).toHaveBeenCalledWith([
        {
          productId: PRODUCT_ID,
          url: '/uploads/new.jpg',
          color: 'green',
          position: 0,
        },
      ]);
    });

    it('does not touch product images when images are not provided', async () => {
      mockProductRepository.findOneBy.mockResolvedValue({ ...savedProduct });

      await service.update(PRODUCT_ID, { price: 1 });

      expect(mockProductImageRepository.delete).not.toHaveBeenCalled();
    });

    it('replaces collection images when collectionImages are provided', async () => {
      mockProductRepository.findOneBy.mockResolvedValue({ ...savedProduct });

      await service.update(PRODUCT_ID, {
        collectionImages: [{ url: '/uploads/c.jpg', color: 'black' }],
      });

      expect(mockCollectionImageRepository.delete).toHaveBeenCalledWith({
        productId: PRODUCT_ID,
      });
      expect(mockCollectionImageRepository.insert).toHaveBeenCalledWith([
        {
          productId: PRODUCT_ID,
          url: '/uploads/c.jpg',
          color: 'black',
          position: 0,
        },
      ]);
    });

    it('clears images when an empty images array is provided', async () => {
      mockProductRepository.findOneBy.mockResolvedValue({ ...savedProduct });

      await service.update(PRODUCT_ID, { images: [] });

      expect(mockProductImageRepository.delete).toHaveBeenCalledWith({
        productId: PRODUCT_ID,
      });
      expect(mockProductImageRepository.insert).not.toHaveBeenCalled();
    });

    it('does not touch collection images when collectionImages are not provided', async () => {
      mockProductRepository.findOneBy.mockResolvedValue({ ...savedProduct });

      await service.update(PRODUCT_ID, { price: 1 });

      expect(mockCollectionImageRepository.delete).not.toHaveBeenCalled();
    });

    it('invalidates the list cache, product image cache, and collection image cache', async () => {
      mockProductRepository.findOneBy.mockResolvedValue({ ...savedProduct });

      await service.update(PRODUCT_ID, { price: 1 });

      expect(mockRedisService.deleteByPrefix).toHaveBeenCalledWith(
        'products:list:',
      );
      expect(mockRedisService.del).toHaveBeenCalledWith(
        `products:images:${PRODUCT_ID}`,
      );
      expect(mockRedisService.del).toHaveBeenCalledWith(
        `products:collectionImages:${PRODUCT_ID}`,
      );
    });

    it('allows toggling isPreOrder', async () => {
      mockProductRepository.findOneBy.mockResolvedValue({ ...savedProduct });

      const result = await service.update(PRODUCT_ID, { isPreOrder: true });

      expect(result.isPreOrder).toBe(true);
    });
  });

  describe('decrementStock', () => {
    const buildManager = (affected: number) => {
      const builder = {
        update: jest.fn().mockReturnThis(),
        set: jest.fn().mockReturnThis(),
        where: jest.fn().mockReturnThis(),
        execute: jest.fn().mockResolvedValue({ affected }),
      };
      const manager = {
        createQueryBuilder: jest.fn().mockReturnValue(builder),
      } as unknown as EntityManager;
      return { builder, manager };
    };

    it('returns true when the guarded update matched a row', async () => {
      const { builder, manager } = buildManager(1);

      await expect(
        service.decrementStock(PRODUCT_ID, 3, manager),
      ).resolves.toBe(true);
      expect(builder.update).toHaveBeenCalledWith(Product);
      expect(builder.where).toHaveBeenCalledWith(
        'id = :id AND stock >= :quantity',
        { id: PRODUCT_ID, quantity: 3 },
      );
    });

    it('returns false when stock was insufficient', async () => {
      const { manager } = buildManager(0);

      await expect(
        service.decrementStock(PRODUCT_ID, 3, manager),
      ).resolves.toBe(false);
    });
  });

  describe('remove', () => {
    it('throws NotFoundException when product id does not exist', async () => {
      mockProductRepository.delete.mockResolvedValue({ affected: 0 });

      await expect(service.remove(PRODUCT_ID)).rejects.toThrow(
        NotFoundException,
      );
      expect(mockRedisService.deleteByPrefix).not.toHaveBeenCalled();
    });

    it('removes product when id exists', async () => {
      mockProductRepository.delete.mockResolvedValue({ affected: 1 });

      await expect(service.remove(PRODUCT_ID)).resolves.toBeUndefined();
      expect(mockProductRepository.delete).toHaveBeenCalledWith({
        id: PRODUCT_ID,
      });
    });

    it('invalidates the list cache, product image cache, and collection image cache', async () => {
      mockProductRepository.delete.mockResolvedValue({ affected: 1 });

      await service.remove(PRODUCT_ID);

      expect(mockRedisService.deleteByPrefix).toHaveBeenCalledWith(
        'products:list:',
      );
      expect(mockRedisService.del).toHaveBeenCalledWith(
        `products:images:${PRODUCT_ID}`,
      );
      expect(mockRedisService.del).toHaveBeenCalledWith(
        `products:collectionImages:${PRODUCT_ID}`,
      );
    });
  });

  describe('findImagesByProduct', () => {
    const images = [
      { id: 'img-1', productId: PRODUCT_ID, url: '/a.jpg', position: 0 },
      { id: 'img-2', productId: PRODUCT_ID, url: '/b.jpg', position: 1 },
    ];

    it('returns images sorted by position', async () => {
      mockProductImageRepository.find.mockResolvedValue(images);

      const result = await service.findImagesByProduct(PRODUCT_ID);

      expect(mockProductImageRepository.find).toHaveBeenCalledWith({
        where: { productId: PRODUCT_ID },
        order: { position: 'ASC' },
      });
      expect(result).toEqual(images);
    });

    it('returns cached images without querying the database', async () => {
      mockRedisService.getJson.mockResolvedValue(images);

      const result = await service.findImagesByProduct(PRODUCT_ID);

      expect(mockRedisService.getJson).toHaveBeenCalledWith(
        `products:images:${PRODUCT_ID}`,
      );
      expect(mockProductImageRepository.find).not.toHaveBeenCalled();
      expect(result).toEqual(images);
    });

    it('caches images after querying the database', async () => {
      mockProductImageRepository.find.mockResolvedValue(images);

      await service.findImagesByProduct(PRODUCT_ID);

      expect(mockRedisService.setJson).toHaveBeenCalledWith(
        `products:images:${PRODUCT_ID}`,
        images,
        300,
      );
    });
  });

  describe('findImagesByProducts', () => {
    const imageA = { id: 'a', productId: PRODUCT_ID, position: 0 };
    const imageB = { id: 'b', productId: OTHER_PRODUCT_ID, position: 0 };

    it('groups images by product id when nothing is cached', async () => {
      mockProductImageRepository.find.mockResolvedValue([imageA, imageB]);

      const result = await service.findImagesByProducts([
        PRODUCT_ID,
        OTHER_PRODUCT_ID,
      ]);

      expect(mockProductImageRepository.find).toHaveBeenCalledWith({
        where: { productId: In([PRODUCT_ID, OTHER_PRODUCT_ID]) },
        order: { position: 'ASC' },
      });
      expect(result.get(PRODUCT_ID)).toEqual([imageA]);
      expect(result.get(OTHER_PRODUCT_ID)).toEqual([imageB]);
      expect(mockRedisService.setJson).toHaveBeenCalledTimes(2);
    });

    it('returns an empty map when no ids are given', async () => {
      const result = await service.findImagesByProducts([]);

      expect(result.size).toBe(0);
      expect(mockProductImageRepository.find).not.toHaveBeenCalled();
    });

    it('uses cached images and only queries the database for missing ids', async () => {
      mockRedisService.mgetJson.mockResolvedValue([[imageA], null]);
      mockProductImageRepository.find.mockResolvedValue([imageB]);

      const result = await service.findImagesByProducts([
        PRODUCT_ID,
        OTHER_PRODUCT_ID,
      ]);

      expect(mockProductImageRepository.find).toHaveBeenCalledWith({
        where: { productId: In([OTHER_PRODUCT_ID]) },
        order: { position: 'ASC' },
      });
      expect(result.get(PRODUCT_ID)).toEqual([imageA]);
      expect(result.get(OTHER_PRODUCT_ID)).toEqual([imageB]);
    });
  });

  describe('findCollectionImagesByProduct', () => {
    const images = [{ id: 'c-1', productId: PRODUCT_ID, position: 0 }];

    it('returns collection images sorted by position', async () => {
      mockCollectionImageRepository.find.mockResolvedValue(images);

      const result = await service.findCollectionImagesByProduct(PRODUCT_ID);

      expect(mockCollectionImageRepository.find).toHaveBeenCalledWith({
        where: { productId: PRODUCT_ID },
        order: { position: 'ASC' },
      });
      expect(result).toEqual(images);
    });

    it('returns cached collection images without querying the database', async () => {
      mockRedisService.getJson.mockResolvedValue(images);

      const result = await service.findCollectionImagesByProduct(PRODUCT_ID);

      expect(mockRedisService.getJson).toHaveBeenCalledWith(
        `products:collectionImages:${PRODUCT_ID}`,
      );
      expect(mockCollectionImageRepository.find).not.toHaveBeenCalled();
      expect(result).toEqual(images);
    });
  });

  describe('findCollectionImagesByProducts', () => {
    it('groups collection images by product id when nothing is cached', async () => {
      const image = { id: 'c', productId: PRODUCT_ID, position: 0 };
      mockCollectionImageRepository.find.mockResolvedValue([image]);

      const result = await service.findCollectionImagesByProducts([
        PRODUCT_ID,
        OTHER_PRODUCT_ID,
      ]);

      expect(result.get(PRODUCT_ID)).toEqual([image]);
      expect(result.get(OTHER_PRODUCT_ID)).toEqual([]);
    });

    it('returns an empty map when no ids are given', async () => {
      const result = await service.findCollectionImagesByProducts([]);

      expect(result.size).toBe(0);
    });
  });
});
