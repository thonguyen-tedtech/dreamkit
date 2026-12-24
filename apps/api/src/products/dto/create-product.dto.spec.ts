import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { ProductType } from '../../common/enums/product-type.enum';
import { CreateProductDto } from './create-product.dto';
import { UpdateProductDto } from './update-product.dto';

const base = {
  name: 'Áo CLB',
  price: 250_000,
  colors: ['black'],
  primaryColor: 'black',
  image: 'https://example.com/a.jpg',
  type: ProductType.Club,
};

describe('CreateProductDto', () => {
  it('accepts a blank video link and collection name as none', async () => {
    const dto = plainToInstance(CreateProductDto, {
      ...base,
      videoUrl: '',
      collectionName: '  ',
    });

    expect(await validate(dto)).toEqual([]);
    expect(dto.videoUrl).toBeNull();
    expect(dto.collectionName).toBeNull();
  });

  it('rejects a type outside the catalogue categories', async () => {
    const dto = plainToInstance(CreateProductDto, { ...base, type: 'cup' });

    const errors = await validate(dto);
    expect(errors.map((error) => error.property)).toEqual(['type']);
  });
});

describe('UpdateProductDto', () => {
  it('clears the video when sent blank', async () => {
    const dto = plainToInstance(UpdateProductDto, { videoUrl: '' });

    expect(await validate(dto)).toEqual([]);
    expect(dto.videoUrl).toBeNull();
  });
});
