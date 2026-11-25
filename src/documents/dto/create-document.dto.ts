import { Transform } from 'class-transformer';
import { IsEnum, IsOptional, IsString, IsUUID, Length } from 'class-validator';
import { DocumentsType, EmbeddingModel } from '@prisma/client';

export class CreateDocumentDto {
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim() : value,
  )
  @IsString()
  @Length(1, 180)
  title: string;

  @IsOptional()
  @IsUUID()
  equipmentId?: string;

  @IsOptional()
  @IsUUID()
  laboratoryId?: string;

  @IsOptional()
  @IsEnum(EmbeddingModel)
  embeddingModel: EmbeddingModel = EmbeddingModel.JINA_EMBEDDINGS_V4;

  @IsOptional()
  @IsEnum(DocumentsType)
  documentType: DocumentsType = DocumentsType.MANUFACTURER_MANUAL;
}
