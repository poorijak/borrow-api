import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { EmbeddingModel } from '@prisma/client';
import type { PrismaService } from '../../prisma/prisma.service';
import { PapedAiService } from './paped-ai.service';
import { UpdateEmbeddingModelDto } from './dto/update-embedding-model.dto';

jest.mock('prisma/prisma.service', () => ({ PrismaService: class {} }), {
  virtual: true,
});

describe('Paped AI embedding settings', () => {
  it('reads or initializes the shared V4 settings without overwriting an existing selection', async () => {
    const setting = {
      id: 'default',
      activeEmbedding: EmbeddingModel.JINA_CLIP_V2,
    };
    const prisma = {
      papedAI: { upsert: jest.fn().mockResolvedValue(setting) },
    };
    const service = new PapedAiService(prisma as unknown as PrismaService);
    await expect(service.getEmbeddingModel()).resolves.toEqual(setting);
    expect(prisma.papedAI.upsert).toHaveBeenCalledWith({
      where: { id: 'default' },
      create: {
        id: 'default',
        activeEmbedding: EmbeddingModel.JINA_EMBEDDINGS_V4,
      },
      update: {},
    });
  });

  it.each(Object.values(EmbeddingModel))(
    'updates the shared settings to %s',
    async (embeddingModel) => {
      const prisma = {
        papedAI: {
          upsert: jest
            .fn()
            .mockResolvedValue({ activeEmbedding: embeddingModel }),
        },
      };
      const service = new PapedAiService(prisma as unknown as PrismaService);
      const dto = plainToInstance(UpdateEmbeddingModelDto, { embeddingModel });
      expect(await validate(dto)).toHaveLength(0);
      await service.updateEmbeddingModel(dto);
      expect(prisma.papedAI.upsert).toHaveBeenCalledWith({
        where: { id: 'default' },
        create: { id: 'default', activeEmbedding: embeddingModel },
        update: { activeEmbedding: embeddingModel },
      });
    },
  );

  it.each([{}, { embeddingModel: 'invalid' }])(
    'rejects an invalid or missing model: %j',
    async (body) => {
      const errors = await validate(
        plainToInstance(UpdateEmbeddingModelDto, body),
      );
      expect(errors.some((error) => error.property === 'embeddingModel')).toBe(
        true,
      );
    },
  );
});
