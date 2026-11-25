import { Injectable } from '@nestjs/common';
import { EmbeddingModel, Prisma } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import { CreateSearchDto } from './dto/create-search.dto';
import { EmbedService } from './embed.service';
import { GenerativeService } from './generative.service';
import type { ChatHistoryMessage, SearchMatch } from './search.types';
import { EquipmentService } from '@/equipment/equipment.service';
import { PapedAiService } from '../paped-ai/paped-ai.service';

@Injectable()
export class SearchService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly embeddings: EmbedService,
    private readonly generative: GenerativeService,
    private readonly equipment: EquipmentService,
    private readonly papedAi: PapedAiService,
  ) {}

  async search(
    input: CreateSearchDto,
    history: ChatHistoryMessage[] = [],
    previousSummary: string | null = null,
  ) {
    const { activeEmbedding: embeddingModel } =
      await this.papedAi.getEmbeddingModel();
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
        equipmentIds: [] as string[],
        equipmentCards: [],
      };
    }
    if (plan.intent === 'TOOLS') {
      const result = await this.generative.answerWithTools(
        input.question,
        plan.historySummary,
        (question) => this.retrieve(question, input, embeddingModel),
      );

      const equipmentCards = await this.equipment.findEquipmentCards(
        result.equipmentIds,
      );
      return {
        answer: result.answer,
        sources: result.sources,
        equipmentIds: result.equipmentIds,
        equipmentCards,
        historySummary: plan.historySummary,
      };
    }
    const groups: { device: string; matches: SearchMatch[] }[] = [];
    if (plan.intent === 'COMPARE') {
      for (const device of plan.devices) {
        const matches = await this.retrieve(
          `${device}: ${plan.topics.join(', ') || plan.rewrittenQuestion}`,
          input,
          embeddingModel,
        );
        groups.push({ device, matches });
      }
    } else {
      groups.push({
        device: plan.devices[0] ?? '',
        matches: await this.retrieve(
          plan.rewrittenQuestion,
          input,
          embeddingModel,
        ),
      });
    }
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
      plan.intent === 'COMPARE'
        ? { devices: plan.devices, topics: plan.topics, groups }
        : undefined,
      plan.historySummary,
    );

    const equipmentIds = generated.equipmentIds ?? [];
    const equipmentCards =
      await this.equipment.findEquipmentCards(equipmentIds);
    return {
      answer: generated.answer,
      sources: generated.sources,
      equipmentIds,
      equipmentCards,
      historySummary: plan.historySummary,
    };
  }

  async retrieve(
    question: string,
    input: CreateSearchDto,
    embeddingModel: EmbeddingModel,
  ): Promise<SearchMatch[]> {
    const { model, embedding } = await this.embeddings.embeddingQuery(
      question,
      embeddingModel,
    );
    const vector = JSON.stringify(embedding);
    const filter = input.documentId
      ? Prisma.sql`AND d."id" = ${input.documentId}`
      : Prisma.empty;
    return this.prisma.$queryRaw<SearchMatch[]>(Prisma.sql`
      SELECT c."id" AS "chunkId", c."documentId", d."originalFilename" AS "filename", d."equipmentId",
        c."content", c."pageStart", c."pageEnd",
        1 - (c."embedding" <=> ${vector}::vector(1024)) AS "score"
      FROM "documents_chunk" c
      JOIN "documents" d ON d."id" = c."documentId"
      WHERE d."status" = 'READY'::"DocumentStatus" AND d."embeddingModel" = ${model}::"EmbeddingModel"
        ${filter}
      ORDER BY c."embedding" <=> ${vector}::vector(1024), c."id"
      LIMIT ${input.topK ?? 5}
    `);
  }
}
