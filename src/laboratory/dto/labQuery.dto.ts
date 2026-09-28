import { TimeSlot } from '@prisma/client';
import { type ActiveStatus } from '@/types';
import { Type } from 'class-transformer';
import { IsDate, IsIn, IsInt, IsOptional, IsString } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

export class GetLaboratoryQueryDto {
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

export class GetLabAvailableQueryDto {
  @ApiProperty({ example: 'morning', enum: ['morning', 'afternoon'] })
  @IsIn(['morning', 'afternoon'])
  slot: TimeSlot;

  @ApiProperty({ example: '2024-01-01', description: 'วันที่ใช้' })
  @Type(() => Date)
  @IsDate()
  bookingDate: Date;
}
