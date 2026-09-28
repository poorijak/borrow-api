import { Transform, Type } from 'class-transformer';
import {
  IsArray,
  IsDate,
  IsIn,
  IsInt,
  IsOptional,
  IsString,
} from 'class-validator';
import type { QuerySortType, ActiveStatus } from '@/types';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class GetEquipmentsQueryDto {
  @ApiPropertyOptional({
    example: 'active',
    enum: ['active', 'inactive'],
  })
  @IsOptional()
  @IsIn(['active', 'inactive'])
  status?: ActiveStatus;

  @ApiProperty({ example: 10 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  limit: number = 10;

  @ApiProperty({ example: 1 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  page: number = 1;

  @ApiPropertyOptional({ example: 'subCategoryId' })
  @IsOptional()
  @Transform(({ value }: { value: string | string[] | undefined }) => {
    if (typeof value === 'string') {
      return value.includes(',') ? value.split(',') : [value];
    }
    return Array.isArray(value) ? value : [value];
  })
  @IsArray()
  subCategoryId?: string[];

  @ApiPropertyOptional({ example: 'categoryId' })
  @IsOptional()
  @Transform(({ value }: { value: string | string[] | undefined }) => {
    if (typeof value === 'string') {
      return value.includes(',') ? value.split(',') : [value];
    }
    return Array.isArray(value) ? value : [value];
  })
  @IsArray()
  categoryId?: string[];

  @ApiPropertyOptional({ example: 'asc', enum: ['asc', 'desc'] })
  @IsOptional()
  @IsIn(['asc', 'desc'])
  totalStock?: QuerySortType;

  @ApiPropertyOptional({ example: 'Sony R6' })
  @IsOptional()
  @IsString()
  search?: string;
}

export class GetEquipmentAvailableQuery {
  @ApiProperty({ example: '2024-01-01', description: 'วันที่เริ่มยืม' })
  @Type(() => Date)
  @IsDate()
  bookingDate: Date;

  @ApiProperty({ example: '2024-01-03', description: 'วันที่คืน' })
  @Type(() => Date)
  @IsDate()
  returnDate: Date;
}
