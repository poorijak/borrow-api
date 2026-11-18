import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import { CreateSearchDto } from './dto/create-search.dto';
import { EmbedService } from './embed.service';
import { GenerativeService } from './generative.service';
import type { ChatHistoryMessage, SearchMatch } from './search.types';

@Injectable()
export class SearchService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly embeddings: EmbedService,
    private readonly generative: GenerativeService,
  ) {}

  async search(
    input: CreateSearchDto,
    history: ChatHistoryMessage[] = [],
    previousSummary: string | null = null,
  ) {
    const plan = await this.generative.rewriteQuestion(
      input.question,
      history,
      previousSummary,
    );
    if (plan.intent === 'CLARIFY') {
      return {
        answer: plan.clarificationQuestion!,
        sources: [] as SearchMatch[],
        historySummary: plan.historySummary,
      };
    }
    const groups =
      plan.intent === 'COMPARE'
        ? await Promise.all(
            plan.devices.map(async (device) => ({
              device,
              matches: await this.retrieve(
                `${device}: ${plan.topics.join(', ') || plan.rewrittenQuestion}`,
                input,
              ),
            })),
          )
        : [
            {
              device: plan.devices[0] ?? '',
              matches: await this.retrieve(plan.rewrittenQuestion, input),
            },
          ];
    const matches = [
      ...new Map(
        groups
          .flatMap((group) => group.matches)
          .map((match) => [match.chunkId, match]),
      ).values(),
    ];
    const generated = await this.generative.answer(
      input.question,
      matches,
      history,
      plan.intent === 'COMPARE'
        ? { devices: plan.devices, topics: plan.topics, groups }
        : undefined,
      plan.historySummary,
    );
    return { ...generated, historySummary: plan.historySummary };
  }

  async retrieve(
    question: string,
    input: CreateSearchDto,
  ): Promise<SearchMatch[]> {
    const { model, embedding } = await this.embeddings.embeddingQuery(question);
    const vector = JSON.stringify(embedding);
    const filter = input.documentId
      ? Prisma.sql`AND d."id" = ${input.documentId}`
      : Prisma.empty;
    return this.prisma.$queryRaw<SearchMatch[]>(Prisma.sql`
      SELECT c."id" AS "chunkId", c."documentId", d."originalFilename" AS "filename",
        c."content", c."pageStart", c."pageEnd",
        1 - (c."embedding" <=> ${vector}::vector(1024)) AS "score"
      FROM "documents_chunk" c
      JOIN "documents" d ON d."id" = c."documentId"
      WHERE d."status" = 'READY'::"DocumentStatus" AND d."embeddingModel" = ${model}
        ${filter}
      ORDER BY c."embedding" <=> ${vector}::vector(1024), c."id"
      LIMIT ${input.topK ?? 5}
    `);
  }
}
