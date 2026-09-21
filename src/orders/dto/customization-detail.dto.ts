import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  Min,
  MaxLength,
} from 'class-validator';

export class CustomizationDetailDto {
  @ApiProperty({ example: 'M', maxLength: 20 })
  @IsString()
  @IsNotEmpty()
  @MaxLength(20)
  size: string;

  @ApiPropertyOptional({
    example: 'RONALDO',
    maxLength: 50,
    description: 'Name to print on the jersey.',
  })
  @IsOptional()
  @IsString()
  @MaxLength(50)
  name?: string;

  @ApiPropertyOptional({
    example: '7',
    maxLength: 10,
    description: 'Jersey number to print.',
  })
  @IsOptional()
  @IsString()
  @MaxLength(10)
  jerseyNumber?: string;

  @ApiProperty({ example: 1, minimum: 1 })
  @IsInt()
  @Min(1)
  quantity: number;
}
