import { SearchService } from './search.service';
import type { PrismaService } from '../../prisma/prisma.service';
import type { EmbedService } from './embed.service';
import type { GenerativeService } from './generative.service';
import type { EquipmentService } from '../equipment/equipment.service';
import type { PapedAiService } from '../paped-ai/paped-ai.service';
import { EmbeddingModel } from '@prisma/client';

jest.mock('../paped-ai/paped-ai.service', () => ({ PapedAiService: class {} }));

jest.mock('../../prisma/prisma.service', () => ({ PrismaService: class {} }));
jest.mock('./embed.service', () => ({ EmbedService: class {} }));
jest.mock('./generative.service', () => ({ GenerativeService: class {} }));
jest.mock(
  '@/equipment/equipment.service',
  () => ({ EquipmentService: class {} }),
  { virtual: true },
);

describe('Search result without equipment', () => {
  it('retrieves comparison devices sequentially and preserves their search topics', async () => {
    const devices = ['Canon R8', 'Canon R6', 'Sony A7'];
    const generative = {
      rewriteQuestion: jest.fn().mockResolvedValue({
        intent: 'COMPARE',
        devices,
        topics: ['video'],
        rewrittenQuestion: 'compare cameras',
        historySummary: 'summary',
      }),
      answer: jest
        .fn()
        .mockResolvedValue({ answer: 'comparison', sources: [] }),
    };
    const equipment = { findEquipmentCards: jest.fn().mockResolvedValue([]) };
    const settings = {
      getEmbeddingModel: jest
        .fn()
        .mockResolvedValueOnce({ activeEmbedding: EmbeddingModel.JINA_CLIP_V2 })
        .mockResolvedValue({
          activeEmbedding: EmbeddingModel.JINA_EMBEDDINGS_V4,
        }),
    };
    const service = new SearchService(
      {} as PrismaService,
      {} as EmbedService,
      generative as unknown as GenerativeService,
      equipment as unknown as EquipmentService,
      settings as unknown as PapedAiService,
    );
    const events: string[] = [];
    const retrieve = jest
      .spyOn(service, 'retrieve')
      .mockImplementation(async (question) => {
        events.push(`start ${question}`);
        await Promise.resolve();
        events.push(`end ${question}`);
        return [];
      });

    await service.search({ question: 'compare cameras' });
    expect(settings.getEmbeddingModel).toHaveBeenCalledTimes(1);
    for (const device of devices) {
      expect(retrieve).toHaveBeenCalledWith(
        `${device}: video`,
        { question: 'compare cameras' },
        EmbeddingModel.JINA_CLIP_V2,
      );
    }

    expect(events).toEqual(
      devices.flatMap((device) => [
        `start ${device}: video`,
        `end ${device}: video`,
      ]),
    );
    expect(generative.answer).toHaveBeenCalledWith(
      'compare cameras',
      [],
      {
        devices,
        topics: ['video'],
        groups: devices.map((device) => ({ device, matches: [] })),
      },
      'summary',
    );
  });

  it('preserves the answer when generation has no equipment IDs', async () => {
    const generative = {
      rewriteQuestion: jest.fn().mockResolvedValue({
        intent: 'SEARCH',
        rewrittenQuestion: 'question',
        devices: [],
        historySummary: 'summary',
      }),
      answer: jest
        .fn()
        .mockResolvedValue({ answer: 'answer without equipment', sources: [] }),
    };
    const equipment = { findEquipmentCards: jest.fn().mockResolvedValue([]) };
    const settings = {
      getEmbeddingModel: jest
        .fn()
        .mockResolvedValueOnce({ activeEmbedding: EmbeddingModel.JINA_CLIP_V2 })
        .mockResolvedValue({
          activeEmbedding: EmbeddingModel.JINA_EMBEDDINGS_V4,
        }),
    };
    const service = new SearchService(
      {} as PrismaService,
      {} as EmbedService,
      generative as unknown as GenerativeService,
      equipment as unknown as EquipmentService,
      settings as unknown as PapedAiService,
    );
    jest.spyOn(service, 'retrieve').mockResolvedValue([]);
    await expect(service.search({ question: 'question' })).resolves.toEqual({
      answer: 'answer without equipment',
      sources: [],
      equipmentIds: [],
      equipmentCards: [],
      historySummary: 'summary',
    });
    expect(equipment.findEquipmentCards).toHaveBeenCalledWith([]);
  });
});
