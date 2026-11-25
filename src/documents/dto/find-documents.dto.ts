import { Type } from 'class-transformer';
import { IsEnum, IsInt, IsOptional, IsUUID, Max, Min } from 'class-validator';
import { DocumentsType } from '@prisma/client';
import { ApiPropertyOptional } from '@nestjs/swagger';

export class FindDocumentsDto {
  @ApiPropertyOptional({
    description: 'หน้าที่ต้องการ เริ่มจาก 1',
    default: 1,
    minimum: 1,
    example: 1,
  })
  @Type(() => Number)
  @IsInt()
  @Min(1)
  page: number = 1;

  @ApiPropertyOptional({
    description: 'จำนวนเอกสารต่อหน้า สูงสุด 100',
    default: 10,
    minimum: 1,
    maximum: 100,
    example: 10,
  })
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit: number = 10;

  @ApiPropertyOptional({
    description: 'กรองตามรหัสอุปกรณ์',
    format: 'uuid',
    example: '86f7ed92-7a8d-4a1c-90f7-0d674f5d05a5',
  })
  @IsOptional()
  @IsUUID()
  equipmentId?: string;

  @ApiPropertyOptional({
    description: 'ประเภทเอกสาร',
    enum: DocumentsType,
    enumName: 'DocumentsType',
    example: DocumentsType.MANUFACTURER_MANUAL,
  })
  @IsOptional()
  @IsEnum(DocumentsType)
  documentType?: DocumentsType;
}
