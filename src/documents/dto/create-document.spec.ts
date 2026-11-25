import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { EmbeddingModel } from '@prisma/client';
import { CreateDocumentDto } from './create-document.dto';

describe('Create document embedding model', () => {
  it('defaults to JINA_EMBEDDINGS_V4 when omitted', async () => {
    const dto = plainToInstance(CreateDocumentDto, { title: 'manual' });
    expect(dto.embeddingModel).toBe(EmbeddingModel.JINA_EMBEDDINGS_V4);
    expect(await validate(dto)).toHaveLength(0);
  });

  it.each(Object.values(EmbeddingModel))(
    'accepts %s',
    async (embeddingModel) => {
      const dto = plainToInstance(CreateDocumentDto, {
        title: 'manual',
        embeddingModel,
      });
      expect(await validate(dto)).toHaveLength(0);
      expect(dto.embeddingModel).toBe(embeddingModel);
    },
  );

  it('rejects a value outside the enum', async () => {
    const dto = plainToInstance(CreateDocumentDto, {
      title: 'manual',
      embeddingModel: 'invalid',
    });
    const errors = await validate(dto);
    expect(errors.some((error) => error.property === 'embeddingModel')).toBe(
      true,
    );
  });
});
