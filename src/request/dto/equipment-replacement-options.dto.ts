import { Type } from 'class-transformer';
import { IsDate, IsOptional, IsString } from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class GetEquipmentTagAvailabilityQuery {
  @ApiProperty({ example: '2026-10-25', description: 'วันที่เริ่มยืม' })
  @Type(() => Date)
  @IsDate()
  borrowDate: Date;

  @ApiProperty({ example: '2026-10-27', description: 'วันที่คืน' })
  @Type(() => Date)
  @IsDate()
  endDate: Date;

  @ApiPropertyOptional({ description: 'ค้นหาชื่ออุปกรณ์หรือรหัส tag' })
  @IsOptional()
  @IsString()
  search?: string;
}
