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

export class GetEquipmentsQueryDto {
  @IsOptional()
  @IsIn(['active', 'inactive'])
  status?: ActiveStatus;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  limit: number = 10;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  page: number = 1;

  @IsOptional()
  @Transform(({ value }: { value: string | string[] | undefined }) => {
    if (typeof value === 'string') {
      return value.includes(',') ? value.split(',') : [value];
    }
    return Array.isArray(value) ? value : [value];
  })
  @IsArray()
  subCategoryId?: string[];

  @IsOptional()
  @Transform(({ value }: { value: string | string[] | undefined }) => {
    if (typeof value === 'string') {
      return value.includes(',') ? value.split(',') : [value];
    }
    return Array.isArray(value) ? value : [value];
  })
  @IsArray()
  categoryId?: string[];

  @IsOptional()
  @IsIn(['asc', 'desc'])
  totalStock?: QuerySortType;

  @IsOptional()
  @IsString()
  search?: string;
}

export class GetEquipmentAvailableQuery {
  @Type(() => Date)
  @IsDate()
  bookingDate: Date;

  @Type(() => Date)
  @IsDate()
  returnDate: Date;
}
