import { ApiProperty } from '@nestjs/swagger';
import { IsEnum } from 'class-validator';
import { ContactStatus } from '../../common/enums/contact-status.enum';

export class UpdateContactStatusDto {
  @ApiProperty({ enum: ContactStatus, example: ContactStatus.Read })
  @IsEnum(ContactStatus)
  status: ContactStatus;
}
