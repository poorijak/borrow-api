import { ApiProperty } from '@nestjs/swagger';
import { EmbeddingModel } from '@prisma/client';
import { IsEnum } from 'class-validator';

export class UpdateEmbeddingModelDto {
  @ApiProperty({
    enum: EmbeddingModel,
    example: EmbeddingModel.JINA_EMBEDDINGS_V4,
  })
  @IsEnum(EmbeddingModel)
  embeddingModel: EmbeddingModel;
}
