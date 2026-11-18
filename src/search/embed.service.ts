import {
  BadGatewayException,
  Injectable,
  ServiceUnavailableException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { z } from 'zod';

const embeddingResponse = z.object({
  data: z
    .array(z.object({ embedding: z.array(z.number().finite()).length(1024) }))
    .length(1),
});

@Injectable()
export class EmbedService {
  constructor(private readonly config: ConfigService) {}

  async embeddingQuery(question: string) {
    const apiKey = this.config.get<string>('JINA_API_KEY')?.trim();
    if (!apiKey)
      throw new ServiceUnavailableException('JINA_API_KEY is not configured');
    const model = 'jina-embeddings-v4';
    const url =
      this.config.get<string>('JINA_EMBEDDINGS_URL')?.trim() ||
      'https://api.jina.ai/v1/embeddings';
    let response: Response;
    try {
      response = await fetch(url, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${apiKey}`,
        },
        body: JSON.stringify({
          model,
          input: [question],
          task: 'retrieval.query',
          dimensions: 1024,
          embedding_type: 'float',
          normalized: true,
          truncate: false,
        }),
        signal: AbortSignal.timeout(60_000),
      });
    } catch {
      throw new ServiceUnavailableException('Jina is unavailable or timed out');
    }
    if (!response.ok)
      throw new BadGatewayException(`Jina returned HTTP ${response.status}`);
    try {
      const { data } = embeddingResponse.parse(await response.json());
      const embedding = data[0].embedding;
      if (!embedding.some((value) => value !== 0))
        throw new Error('Zero vector');
      return { model, embedding };
    } catch {
      throw new BadGatewayException(
        'Jina returned an invalid 1024-dimensional vector',
      );
    }
  }
}
