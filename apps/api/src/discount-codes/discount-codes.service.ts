import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Not, Repository } from 'typeorm';
import { PaginatedResult } from '../common/interfaces/paginated-result.interface';
import { toPaginatedResult } from '../common/pagination.util';
import { DiscountCodeStatus } from '../common/enums/discount-code-status.enum';
import { CreateDiscountCodeDto } from './dto/create-discount-code.dto';
import {
  DEFAULT_DISCOUNT_CODE_LIMIT,
  DEFAULT_DISCOUNT_CODE_PAGE,
  ListDiscountCodesQueryDto,
} from './dto/list-discount-codes-query.dto';
import { UpdateDiscountCodeDto } from './dto/update-discount-code.dto';
import { DiscountCode } from './entities/discount-code.entity';

@Injectable()
export class DiscountCodesService {
  constructor(
    @InjectRepository(DiscountCode)
    private readonly discountCodeRepository: Repository<DiscountCode>,
  ) {}

  private normalizeCode(code: string): string {
    return code.trim().toUpperCase();
  }

  async create(
    createDiscountCodeDto: CreateDiscountCodeDto,
  ): Promise<DiscountCode> {
    const code = this.normalizeCode(createDiscountCodeDto.code);

    const existing = await this.discountCodeRepository.findOneBy({ code });

    if (existing) {
      throw new ConflictException(`Discount code "${code}" already exists`);
    }

    const discountCode = this.discountCodeRepository.create({
      ...createDiscountCodeDto,
      code,
      status: createDiscountCodeDto.status ?? DiscountCodeStatus.Active,
    });

    return this.discountCodeRepository.save(discountCode);
  }

  async findAll(
    query: ListDiscountCodesQueryDto = {},
  ): Promise<PaginatedResult<DiscountCode>> {
    const page = query.page ?? DEFAULT_DISCOUNT_CODE_PAGE;
    const limit = query.limit ?? DEFAULT_DISCOUNT_CODE_LIMIT;

    const [data, total] = await this.discountCodeRepository.findAndCount({
      order: { createdAt: 'DESC' },
      skip: (page - 1) * limit,
      take: limit,
    });

    return toPaginatedResult(data, total, page, limit);
  }

  async findOne(id: string): Promise<DiscountCode> {
    const discountCode = await this.discountCodeRepository.findOneBy({ id });

    if (!discountCode) {
      throw new NotFoundException(`Discount code with id "${id}" not found`);
    }

    return discountCode;
  }

  async update(
    id: string,
    updateDiscountCodeDto: UpdateDiscountCodeDto,
  ): Promise<DiscountCode> {
    const update: UpdateDiscountCodeDto & { code?: string } = {
      ...updateDiscountCodeDto,
    };

    if (update.code) {
      const code = this.normalizeCode(update.code);
      const conflicting = await this.discountCodeRepository.findOneBy({
        code,
        id: Not(id),
      });

      if (conflicting) {
        throw new ConflictException(`Discount code "${code}" already exists`);
      }

      update.code = code;
    }

    const discountCode = await this.findOne(id);
    Object.assign(discountCode, update);
    return this.discountCodeRepository.save(discountCode);
  }

  async remove(id: string): Promise<void> {
    const result = await this.discountCodeRepository.delete({ id });

    if (!result.affected) {
      throw new NotFoundException(`Discount code with id "${id}" not found`);
    }
  }

  async resolveForCheckout(
    code: string,
    orderTotal: number,
  ): Promise<DiscountCode> {
    const normalized = this.normalizeCode(code);

    const discountCode = await this.discountCodeRepository.findOneBy({
      code: normalized,
      status: DiscountCodeStatus.Active,
    });

    if (!discountCode) {
      throw new BadRequestException(
        `Discount code "${normalized}" is not valid`,
      );
    }

    if (orderTotal < discountCode.minOrderTotal) {
      throw new BadRequestException(
        `Order total does not meet the minimum required for discount code "${normalized}"`,
      );
    }

    return discountCode;
  }
}
