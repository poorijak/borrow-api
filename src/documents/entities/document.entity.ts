import { ApiProperty } from '@nestjs/swagger';
import { DocumentsType, DocumentStatus, EmbeddingModel } from '@prisma/client';

class DocumentEquipmentEntity {
  @ApiProperty({ format: 'uuid' })
  id: string;

  @ApiProperty({ example: 'กล้อง Sony A7 IV' })
  title: string;
}

class DocumentLaboratoryEntity {
  @ApiProperty({ format: 'uuid' })
  id: string;

  @ApiProperty({ example: 'ห้องปฏิบัติการถ่ายภาพ' })
  name: string;
}

export class DocumentEntity {
  @ApiProperty({ format: 'uuid' })
  id: string;

  @ApiProperty({ example: 'คู่มือการใช้งาน Sony A7 IV' })
  title: string;

  @ApiProperty({ example: 'sony-a7iv-manual.pdf' })
  originalFilename: string;

  @ApiProperty({
    type: String,
    pattern: '^[0-9]+$',
    example: '5242880',
    description: 'ขนาดไฟล์เป็นไบต์ ส่งเป็น string เพื่อรักษาค่า BigInt',
  })
  sizeBytes: string;

  @ApiProperty({ type: Number, nullable: true, example: 120 })
  pageCount: number | null;

  @ApiProperty({ enum: DocumentsType, enumName: 'DocumentsType' })
  documentType: DocumentsType;

  @ApiProperty({ type: String, format: 'uuid', nullable: true })
  equipmentId: string | null;

  @ApiProperty({ type: String, format: 'uuid', nullable: true })
  labId: string | null;

  @ApiProperty({ enum: DocumentStatus, enumName: 'DocumentStatus' })
  status: DocumentStatus;

  @ApiProperty({ type: String, format: 'date-time' })
  createdAt: string;

  @ApiProperty({ type: String, format: 'date-time' })
  updatedAt: string;

  @ApiProperty({ type: () => DocumentEquipmentEntity, nullable: true })
  equipment: DocumentEquipmentEntity | null;

  @ApiProperty({ type: () => DocumentLaboratoryEntity, nullable: true })
  laboratory: DocumentLaboratoryEntity | null;
}

export class DocumentDetailEntity extends DocumentEntity {
  @ApiProperty({ example: 'document/equipment/document-id' })
  storageKey: string;

  @ApiProperty({ example: 'application/pdf' })
  mimeType: string;

  @ApiProperty({ description: 'SHA-256 ของไฟล์', example: 'a'.repeat(64) })
  fileHash: string;

  @ApiProperty({
    enum: EmbeddingModel,
    example: EmbeddingModel.JINA_EMBEDDINGS_V4,
  })
  embeddingModel: EmbeddingModel;
}

class DocumentsMetaEntity {
  @ApiProperty({ example: 25, minimum: 0 })
  totalCount: number;

  @ApiProperty({ example: 1, minimum: 1 })
  page: number;

  @ApiProperty({ example: 10, minimum: 1, maximum: 100 })
  limit: number;

  @ApiProperty({
    example: 3,
    minimum: 0,
    description: 'จำนวนหน้าจากผลที่กรองแล้ว เป็น 0 เมื่อไม่มีข้อมูล',
  })
  totalPage: number;
}

export class DocumentsResponseEntity {
  @ApiProperty({ type: [DocumentEntity] })
  data: DocumentEntity[];

  @ApiProperty({ type: () => DocumentsMetaEntity })
  meta: DocumentsMetaEntity;
}

export class DocumentErrorEntity {
  @ApiProperty({ example: 400 })
  statusCode: number;

  @ApiProperty({
    oneOf: [{ type: 'string' }, { type: 'array', items: { type: 'string' } }],
    example: ['equipmentId must be a UUID'],
  })
  message: string | string[];

  @ApiProperty({ example: 'Bad Request' })
  error: string;
}
