import { TimeSlot } from '@prisma/client';
import { Type } from 'class-transformer';
import { IsDate, IsIn, IsOptional, IsString } from 'class-validator';
import { ApiPropertyOptional } from '@nestjs/swagger';

export class AddToBagDto {
  @ApiPropertyOptional({
    example: 'user-uuid-001',
    description: 'รหัสผู้ใช้ (ถ้าไม่ส่งจะใช้จาก JWT token)',
  })
  @IsOptional()
  @IsString()
  userId?: string;

  @ApiPropertyOptional({
    example: 'eq-001',
    description: 'รหัสอุปกรณ์ (กรณีเพิ่มอุปกรณ์เดี่ยว)',
  })
  @IsOptional()
  @IsString()
  equipmentId?: string;

  @ApiPropertyOptional({
    example: 'set-001',
    description: 'รหัสเซ็ตอุปกรณ์ (กรณีเพิ่มเซ็ตอุปกรณ์)',
  })
  @IsOptional()
  @IsString()
  equipmentSetId?: string;

  @ApiPropertyOptional({
    example: 'lab-001',
    description: 'รหัสห้องปฏิบัติการ (กรณีจองห้องแล็บ)',
  })
  @IsOptional()
  @IsString()
  labId?: string;

  @ApiPropertyOptional({
    example: '2024-07-03',
    description: 'วันที่เริ่มใช้งาน / วันที่ยืม',
  })
  @IsOptional()
  @Type(() => Date)
  @IsDate()
  startDate?: Date;

  @ApiPropertyOptional({
    example: '2024-07-05',
    description: 'วันที่คืน',
  })
  @IsOptional()
  @Type(() => Date)
  @IsDate()
  endDate?: Date;

  @ApiPropertyOptional({
    example: 'morning',
    enum: ['morning', 'afternoon'],
    description: 'ช่วงเวลาที่จองห้องแล็บ',
  })
  @IsOptional()
  @IsIn(['morning', 'afternoon'])
  slot?: TimeSlot;
}
