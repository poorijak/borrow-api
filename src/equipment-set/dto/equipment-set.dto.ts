import type { ActiveStatus } from '@/types';
import { ApiProperty } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsDate, IsIn, IsInt, IsOptional, IsString } from 'class-validator';

export class GetEquipmentSetQueryDto {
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
  @IsString()
  search?: string;
}

export class GetEquipmentSetAvailableQuery {
  @ApiProperty({ example: '2024-07-03', description: 'วันที่เริ่มยืม' })
  @Type(() => Date)
  @IsDate()
  bookingDate: Date;

  @ApiProperty({ example: '2024-07-03', description: 'วันที่เริ่มยืม' })
  @Type(() => Date)
  @IsDate()
  returnDate: Date;
}
