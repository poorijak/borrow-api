import { NotFoundException, UnauthorizedException } from '@nestjs/common';
import { ConversationService } from './conversation.service';
import type { PrismaService } from '../../prisma/prisma.service';
import type { SearchService } from '../search/search.service';
import type { EquipmentService } from '../equipment/equipment.service';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { FindConversationsDto } from './dto/find-conversations.dto';

jest.mock('../../prisma/prisma.service', () => ({ PrismaService: class {} }));
jest.mock('../search/search.service', () => ({ SearchService: class {} }));
jest.mock('../equipment/equipment.service', () => ({
  EquipmentService: class {},
}));

describe('Conversation ownership', () => {
  const ownerId = 'owner';
  const room = { id: 'room', userId: ownerId };
  let service: ConversationService;
  let prisma: {
    conversations: {
      findMany: jest.Mock;
      create: jest.Mock;
      findFirst: jest.Mock;
    };
    conversation_messages: { findMany: jest.Mock; upsert: jest.Mock };
  };
  let search: { search: jest.Mock };
  let equipment: { findEquipmentCards: jest.Mock };

  beforeEach(() => {
    prisma = {
      conversations: {
        findMany: jest.fn().mockResolvedValue([room]),
        create: jest.fn().mockResolvedValue(room),
        findFirst: jest
          .fn()
          .mockImplementation(({ where }) =>
            Promise.resolve(
              where.id === room.id && where.userId === ownerId ? room : null,
            ),
          ),
      },
      conversation_messages: {
        findMany: jest.fn().mockResolvedValue([]),
        upsert: jest.fn(),
      },
    };
    search = { search: jest.fn() };
    equipment = { findEquipmentCards: jest.fn().mockResolvedValue([]) };
    service = new ConversationService(
      prisma as unknown as PrismaService,
      search as unknown as SearchService,
      equipment as unknown as EquipmentService,
    );
  });

  it('loads equipment cards for history in one query and preserves each message order', async () => {
    prisma.conversation_messages.findMany.mockResolvedValue([
      { id: 'one', equipmentIds: ['a', 'b'], content: 'compare' },
      { id: 'two', equipmentIds: ['b'], content: 'follow-up' },
      { id: 'three', equipmentIds: [], content: 'user' },
    ]);
    const a = { id: 'a', title: 'R6', mainImage: 'r6.webp' };
    const b = { id: 'b', title: 'A7', mainImage: 'a7.webp' };
    equipment.findEquipmentCards.mockResolvedValue([b, a]);
    const messages = await service.message(room.id, ownerId);
    expect(messages.map((message) => message.equipmentCards)).toEqual([
      [a, b],
      [b],
      [],
    ]);
    expect(equipment.findEquipmentCards).toHaveBeenCalledTimes(1);
    expect(equipment.findEquipmentCards).toHaveBeenCalledWith(['a', 'b', 'b']);
  });

  it('omits deleted equipment and skips lookup when there are no equipment IDs', async () => {
    prisma.conversation_messages.findMany.mockResolvedValue([
      { id: 'one', equipmentIds: [] },
    ]);
    expect((await service.message(room.id, ownerId))[0].equipmentCards).toEqual(
      [],
    );
    expect(equipment.findEquipmentCards).not.toHaveBeenCalled();
    prisma.conversation_messages.findMany.mockResolvedValue([
      { id: 'two', equipmentIds: ['deleted'] },
    ]);
    expect((await service.message(room.id, ownerId))[0].equipmentCards).toEqual(
      [],
    );
  });

  it('returns equipment cards on an idempotent send retry without asking AI again', async () => {
    const card = { id: 'a', title: 'R6', mainImage: 'r6.webp' };
    prisma.conversation_messages.findMany.mockResolvedValue([
      { role: 'USER', content: 'question', equipmentIds: [] },
      { role: 'ASSISTANT', content: 'answer', equipmentIds: ['a'] },
    ]);
    equipment.findEquipmentCards.mockResolvedValue([card]);
    const result = await service.send(
      room.id,
      { content: 'question', clientRequestId: 'request' },
      ownerId,
    );
    expect(result.assistantMessage.equipmentCards).toEqual([card]);
    expect(search.search).not.toHaveBeenCalled();
  });

  it('lists only rooms belonging to the authenticated user', async () => {
    await service.list(ownerId);
    expect(prisma.conversations.findMany).toHaveBeenCalledWith(
      expect.objectContaining({ where: { userId: ownerId } }),
    );
  });

  it('assigns the authenticated user when creating a room', async () => {
    await service.createRoom(ownerId);
    expect(prisma.conversations.create).toHaveBeenCalledWith({
      data: { userId: ownerId },
    });
  });

  it('returns five rooms and checks one extra row for the next page', async () => {
    const rooms = Array.from({ length: 6 }, (_, index) => ({
      ...room,
      id: `room-${index}`,
    }));
    prisma.conversations.findMany.mockResolvedValue(rooms);
    await expect(service.list(ownerId)).resolves.toEqual({
      data: rooms.slice(0, 5),
      meta: { page: 1, limit: 5, hasNextPage: true },
    });
    expect(prisma.conversations.findMany).toHaveBeenCalledWith({
      where: { userId: ownerId },
      orderBy: [{ updatedAt: 'desc' }, { id: 'desc' }],
      skip: 0,
      take: 6,
    });
  });

  it('stops pagination when the last page contains exactly five rooms', async () => {
    const rooms = Array.from({ length: 5 }, (_, index) => ({
      ...room,
      id: `room-${index + 5}`,
    }));
    prisma.conversations.findMany.mockResolvedValue(rooms);
    await expect(service.list(ownerId, { page: 2, limit: 5 })).resolves.toEqual(
      {
        data: rooms,
        meta: { page: 2, limit: 5, hasNextPage: false },
      },
    );
    expect(prisma.conversations.findMany).toHaveBeenCalledWith(
      expect.objectContaining({ where: { userId: ownerId }, skip: 5, take: 6 }),
    );
  });

  it('returns an empty page when there are no rooms', async () => {
    prisma.conversations.findMany.mockResolvedValue([]);
    await expect(service.list(ownerId)).resolves.toEqual({
      data: [],
      meta: { page: 1, limit: 5, hasNextPage: false },
    });
  });

  it('validates pagination and transforms query strings', async () => {
    const query = plainToInstance(FindConversationsDto, {
      page: '2',
      limit: '5',
    });
    expect(await validate(query)).toHaveLength(0);
    expect(query).toEqual({ page: 2, limit: 5 });
    for (const invalid of [
      { page: 0 },
      { page: 1.5 },
      { limit: -1 },
      { limit: 101 },
      { page: 'bad' },
    ]) {
      expect(
        await validate(plainToInstance(FindConversationsDto, invalid)),
      ).not.toHaveLength(0);
    }
  });

  it('allows the owner to read messages', async () => {
    await expect(service.message(room.id, ownerId)).resolves.toEqual([]);
    expect(prisma.conversation_messages.findMany).toHaveBeenCalled();
  });

  it('rejects reading another user’s messages before querying messages', async () => {
    await expect(service.message(room.id, 'other')).rejects.toThrow(
      NotFoundException,
    );
    expect(prisma.conversation_messages.findMany).not.toHaveBeenCalled();
  });

  it('rejects sending to another user’s room before accessing cached replies or invoking search', async () => {
    await expect(
      service.send(
        room.id,
        { content: 'question', clientRequestId: 'request' },
        'other',
      ),
    ).rejects.toThrow(NotFoundException);
    expect(prisma.conversation_messages.findMany).not.toHaveBeenCalled();
    expect(prisma.conversation_messages.upsert).not.toHaveBeenCalled();
    expect(search.search).not.toHaveBeenCalled();
  });

  it('rejects missing identity instead of omitting the Prisma ownership filter', async () => {
    expect(() => service.list(undefined as unknown as string)).toThrow(
      UnauthorizedException,
    );
    expect(() => service.createRoom('')).toThrow(UnauthorizedException);
    await expect(service.room(room.id, '')).rejects.toThrow(
      UnauthorizedException,
    );
    expect(prisma.conversations.findMany).not.toHaveBeenCalled();
    expect(prisma.conversations.create).not.toHaveBeenCalled();
    expect(prisma.conversations.findFirst).not.toHaveBeenCalled();
  });
});
