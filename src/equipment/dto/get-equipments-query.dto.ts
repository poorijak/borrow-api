import { Transform, Type } from 'class-transformer';
import {
  IsArray,
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  Min,
} from 'class-validator';
import { type QuerySortType, type ActiveStatus } from '@/types';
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
  @Min(1)
  limit: number = 10;

  @ApiProperty({ example: 1 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  page: number = 1;

  @ApiPropertyOptional({ format: 'uuid', description: 'กรองหมวดหลัก' })
  @IsOptional()
  @IsUUID()
  mainCateId?: string;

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
