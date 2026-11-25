import { ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsEnum, IsString, IsUUID, Length, ValidateIf } from 'class-validator';
import { DocumentsType } from '@prisma/client';

export class UpdateDocumentDto {
  @ApiPropertyOptional({ minLength: 1, maxLength: 180 })
  @ValidateIf((_object, value) => value !== undefined)
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim() : value,
  )
  @IsString()
  @Length(1, 180)
  title?: string;

  @ApiPropertyOptional({ enum: DocumentsType })
  @ValidateIf((_object, value) => value !== undefined)
  @IsEnum(DocumentsType)
  documentType?: DocumentsType;

  @ApiPropertyOptional({
    type: String,
    format: 'uuid',
    nullable: true,
    description: 'รหัสอุปกรณ์ ส่ง null เพื่อยกเลิกการผูก',
  })
  @ValidateIf((_object, value) => value !== undefined && value !== null)
  @IsUUID()
  equipmentId?: string | null;

  @ApiPropertyOptional({
    type: String,
    format: 'uuid',
    nullable: true,
    description: 'รหัสห้อง ส่ง null เพื่อยกเลิกการผูก',
  })
  @ValidateIf((_object, value) => value !== undefined && value !== null)
  @IsUUID()
  laboratoryId?: string | null;
}
