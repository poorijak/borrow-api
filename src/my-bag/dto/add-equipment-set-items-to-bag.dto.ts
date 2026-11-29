import { Transform } from 'class-transformer';
import { normalizeBagDate } from '@/common/libs/bag-date';
import { IsDate, IsOptional, IsString } from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class AddEquipmentSetItemsToBagDto {
  @ApiPropertyOptional({
    example: 'user-uuid-001',
    description: 'รหัสผู้ใช้ (ถ้าไม่ส่งจะใช้จาก JWT token)',
  })
  @IsOptional()
  @IsString()
  userId?: string;

  @ApiProperty({
    example: 'set-001',
    description: 'รหัสเซ็ตอุปกรณ์ที่จะเพิ่มลงกระเป๋าแบบแยกชิ้น',
  })
  @IsString()
  equipmentSetId: string;

  @ApiProperty({
    type: String,
    format: 'date-time',
    example: '2026-10-21T00:00:00+07:00',
    description: 'วันที่เริ่มใช้งาน / วันที่ยืม',
  })
  @Transform(({ value }) => normalizeBagDate(value, 'start'))
  @IsDate()
  startDate!: Date;

  @ApiProperty({
    type: String,
    format: 'date-time',
    example: '2026-10-23T00:00:00+07:00',
    description: 'วันที่คืน',
  })
  @Transform(({ value }) => normalizeBagDate(value, 'end'))
  @IsDate()
  endDate!: Date;
}
