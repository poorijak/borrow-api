import { Injectable } from '@nestjs/common';
import { PrismaService } from 'prisma/prisma.service';
import { EmbeddingModel } from '@prisma/client';
import { UpdateEmbeddingModelDto } from './dto/update-embedding-model.dto';

const SETTINGS_ID = 'default';

@Injectable()
export class PapedAiService {
  constructor(private readonly prisma: PrismaService) {}

  getEmbeddingModel() {
    return this.prisma.papedAI.upsert({
      where: { id: SETTINGS_ID },
      create: {
        id: SETTINGS_ID,
        activeEmbedding: EmbeddingModel.JINA_EMBEDDINGS_V4,
      },
      update: {},
    });
  }

  updateEmbeddingModel({ embeddingModel }: UpdateEmbeddingModelDto) {
    return this.prisma.papedAI.upsert({
      where: { id: SETTINGS_ID },
      create: { id: SETTINGS_ID, activeEmbedding: embeddingModel },
      update: { activeEmbedding: embeddingModel },
    });
  }
}
