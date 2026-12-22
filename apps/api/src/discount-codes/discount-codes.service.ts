import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { PaginatedResult } from '../common/interfaces/paginated-result.interface';
import { DiscountCodeStatus } from '../common/enums/discount-code-status.enum';
import { CreateDiscountCodeDto } from './dto/create-discount-code.dto';
import {
  DEFAULT_DISCOUNT_CODE_LIMIT,
  DEFAULT_DISCOUNT_CODE_PAGE,
  ListDiscountCodesQueryDto,
} from './dto/list-discount-codes-query.dto';
import { UpdateDiscountCodeDto } from './dto/update-discount-code.dto';
import {
  DiscountCode,
  DiscountCodeDocument,
} from './entities/discount-code.entity';

@Injectable()
export class DiscountCodesService {
  constructor(
    @InjectModel(DiscountCode.name)
    private readonly discountCodeModel: Model<DiscountCodeDocument>,
  ) {}

  private normalizeCode(code: string): string {
    return code.trim().toUpperCase();
  }

  async create(
    createDiscountCodeDto: CreateDiscountCodeDto,
  ): Promise<DiscountCodeDocument> {
    const code = this.normalizeCode(createDiscountCodeDto.code);

    const existing = await this.discountCodeModel.findOne({ code }).exec();

    if (existing) {
      throw new ConflictException(`Discount code "${code}" already exists`);
    }

    const discountCode = new this.discountCodeModel({
      ...createDiscountCodeDto,
      code,
      status: createDiscountCodeDto.status ?? DiscountCodeStatus.Active,
    });

    return discountCode.save();
  }

  async findAll(
    query: ListDiscountCodesQueryDto = {},
  ): Promise<PaginatedResult<DiscountCodeDocument>> {
    const page = query.page ?? DEFAULT_DISCOUNT_CODE_PAGE;
    const limit = query.limit ?? DEFAULT_DISCOUNT_CODE_LIMIT;
    const skip = (page - 1) * limit;

    const [data, total] = await Promise.all([
      this.discountCodeModel
        .find()
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit)
        .exec(),
      this.discountCodeModel.countDocuments().exec(),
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

  async findOne(id: string): Promise<DiscountCodeDocument> {
    const discountCode = await this.discountCodeModel.findById(id).exec();

    if (!discountCode) {
      throw new NotFoundException(`Discount code with id "${id}" not found`);
    }

    return discountCode;
  }

  async update(
    id: string,
    updateDiscountCodeDto: UpdateDiscountCodeDto,
  ): Promise<DiscountCodeDocument> {
    const update: UpdateDiscountCodeDto & { code?: string } = {
      ...updateDiscountCodeDto,
    };

    if (update.code) {
      const code = this.normalizeCode(update.code);
      const conflicting = await this.discountCodeModel
        .findOne({ code, _id: { $ne: id } })
        .exec();

      if (conflicting) {
        throw new ConflictException(`Discount code "${code}" already exists`);
      }

      update.code = code;
    }

    const discountCode = await this.discountCodeModel
      .findByIdAndUpdate(id, update, { new: true })
      .exec();

    if (!discountCode) {
      throw new NotFoundException(`Discount code with id "${id}" not found`);
    }

    return discountCode;
  }

  async remove(id: string): Promise<void> {
    const result = await this.discountCodeModel.findByIdAndDelete(id).exec();

    if (!result) {
      throw new NotFoundException(`Discount code with id "${id}" not found`);
    }
  }

  async resolveForCheckout(
    code: string,
    orderTotal: number,
  ): Promise<DiscountCodeDocument> {
    const normalized = this.normalizeCode(code);

    const discountCode = await this.discountCodeModel
      .findOne({ code: normalized, status: DiscountCodeStatus.Active })
      .exec();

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
