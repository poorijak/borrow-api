import {
  BadGatewayException,
  Injectable,
  Logger,
  ServiceUnavailableException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { z } from 'zod';
import { randomUUID } from 'node:crypto';
import { EmbeddingModel } from '@prisma/client';

const embeddingResponse = z.object({
  data: z
    .array(z.object({ embedding: z.array(z.number().finite()).length(1024) }))
    .length(1),
});

@Injectable()
export class EmbedService {
  private readonly logger = new Logger(EmbedService.name);

  private inFlight = 0;

  constructor(private readonly config: ConfigService) {}

  private async handleError(
    response: Response,
    traceId: string,
  ): Promise<never> {
    const detail = await response
      .text()
      .catch(() => 'Unable to read error body');
    this.logger.error({
      message: 'Jina embedding request failed',
      traceId,
      status: response.status,
      retryAfter: response.headers.get('retry-after'),
      requestId: response.headers.get('x-request-id'),
      detail: detail.slice(0, 4000),
    });
    throw new BadGatewayException(`Jina returned HTTP ${response.status}`);
  }

  async embeddingQuery(question: string, embeddingModel: EmbeddingModel) {
    const apiKey = this.config.get<string>('JINA_API_KEY')?.trim();
    if (!apiKey)
      throw new ServiceUnavailableException('JINA_API_KEY is not configured');
    const url =
      this.config.get<string>('JINA_EMBEDDINGS_URL')?.trim() ||
      'https://api.jina.ai/v1/embeddings';
    const traceId = randomUUID();
    const startedAt = Date.now();
    let response: Response | undefined;
    let outcome = 'error';
    this.logger.log({
      event: 'JINA_START',
      service: 'api',
      traceId,
      embeddingModel,
      startedAt: new Date(startedAt).toISOString(),
      inFlight: ++this.inFlight,
    });
    try {
      try {
        response = await fetch(url, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${apiKey}`,
          },
          body: JSON.stringify({
            model:
              embeddingModel === EmbeddingModel.JINA_EMBEDDINGS_V4
                ? 'jina-embeddings-v4'
                : 'jina-clip-v2',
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
        throw new ServiceUnavailableException(
          'Jina is unavailable or timed out',
        );
      }
      if (!response.ok) await this.handleError(response, traceId);
      try {
        const { data } = embeddingResponse.parse(await response.json());
        const embedding = data[0].embedding;
        if (!embedding.some((value) => value !== 0))
          throw new Error('Zero vector');
        outcome = 'success';
        return { model: embeddingModel, embedding };
      } catch {
        throw new BadGatewayException(
          'Jina returned an invalid 1024-dimensional vector',
        );
      }
    } finally {
      this.logger.log({
        event: 'JINA_END',
        service: 'api',
        traceId,
        embeddingModel:
          embeddingModel === EmbeddingModel.JINA_EMBEDDINGS_V4
            ? 'jina-embeddings-v4'
            : 'jina-clip-v2',
        outcome,
        status: response?.status ?? null,
        upstreamRequestId: response?.headers.get('x-request-id') ?? null,
        durationMs: Date.now() - startedAt,
        inFlight: --this.inFlight,
      });
    }
  }
}
