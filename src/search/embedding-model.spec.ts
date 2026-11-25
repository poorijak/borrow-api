import { ConfigService } from '@nestjs/config';
import { Logger } from '@nestjs/common';
import { EmbeddingModel } from '@prisma/client';
import { EmbedService } from './embed.service';

describe('Selected query embedding model', () => {
  afterEach(() => jest.restoreAllMocks());

  it.each([
    [EmbeddingModel.JINA_CLIP_V2, 'jina-clip-v2'],
    [EmbeddingModel.JINA_EMBEDDINGS_V4, 'jina-embeddings-v4'],
  ] as const)(
    'sends %s to Jina as %s and returns the same enum for retrieval',
    async (selected, model) => {
      jest.spyOn(Logger.prototype, 'log').mockImplementation(() => undefined);
      const fetch = jest.spyOn(globalThis, 'fetch').mockResolvedValue(
        new Response(
          JSON.stringify({
            data: [{ embedding: Array<number>(1024).fill(0.1) }],
          }),
        ),
      );
      const service = new EmbedService(
        new ConfigService({ JINA_API_KEY: 'test' }),
      );
      await expect(
        service.embeddingQuery('question', selected),
      ).resolves.toMatchObject({ model: selected });
      expect(fetch).toHaveBeenCalledWith(
        expect.any(String),
        expect.objectContaining({
          body: JSON.stringify({
            model,
            input: ['question'],
            task: 'retrieval.query',
            dimensions: 1024,
            embedding_type: 'float',
            normalized: true,
            truncate: false,
          }),
        }),
      );
    },
  );
});
