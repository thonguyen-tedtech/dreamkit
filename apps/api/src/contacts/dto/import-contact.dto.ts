import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayMinSize,
  IsArray,
  IsDateString,
  IsEnum,
  IsOptional,
  ValidateNested,
} from 'class-validator';
import { ContactStatus } from '../../common/enums/contact-status.enum';
import { CreateContactDto } from './create-contact.dto';

/** A contact message from the old system, with its own status and date. */
export class ImportContactDto extends CreateContactDto {
  @ApiPropertyOptional({ enum: ContactStatus, default: ContactStatus.Unread })
  @IsOptional()
  @IsEnum(ContactStatus)
  status?: ContactStatus;

  @ApiProperty()
  @IsDateString()
  createdAt: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsDateString()
  updatedAt?: string;
}

export class ImportContactsDto {
  @ApiProperty({ type: [ImportContactDto] })
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(1000)
  @ValidateNested({ each: true })
  @Type(() => ImportContactDto)
  contacts: ImportContactDto[];
}
