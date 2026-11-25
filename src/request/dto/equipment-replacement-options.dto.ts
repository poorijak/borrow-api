import { Type } from 'class-transformer';
import {
  IsDate,
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  Min,
} from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class GetEquipmentTagAvailabilityQuery {
  @ApiPropertyOptional({ format: 'uuid', description: 'กรองอุปกรณ์ตาม ID' })
  @IsOptional()
  @IsUUID()
  equipmentId?: string;

  @ApiPropertyOptional({ default: 1, minimum: 1 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  page?: number = 1;

  @ApiProperty({ example: '2026-10-25', description: 'วันที่เริ่มยืม' })
  @Type(() => Date)
  @IsDate()
  borrowDate!: Date;

  @ApiProperty({ example: '2026-10-27', description: 'วันที่คืน' })
  @Type(() => Date)
  @IsDate()
  endDate!: Date;

  @ApiPropertyOptional({ description: 'ค้นหาชื่ออุปกรณ์หรือรหัส tag' })
  @IsOptional()
  @IsString()
  search?: string;

  @ApiPropertyOptional({ example: '2026-10-27', description: 'วันที่คืน' })
  @IsOptional()
  @IsString()
  categoryId?: string;
}
