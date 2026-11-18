import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { SendMessageDto } from './dto/send-message.dto';
import { Prisma } from '@prisma/client';
import { SearchService } from '../search/search.service';
import type { ChatHistoryMessage } from '../search/search.types';

@Injectable()
export class ConversationService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly search: SearchService,
  ) {}

  list() {
    return this.prisma.conversations.findMany({
      orderBy: [{ updatedAt: 'desc' }, { id: 'desc' }],
    });
  }

  createRoom() {
    return this.prisma.conversations.create({ data: {} });
  }

  async message(id: string) {
    await this.room(id);

    const message = await this.prisma.conversation_messages.findMany({
      where: { conversationId: id },
      orderBy: { sequence: 'asc' },
    });

    return message;
  }

  async room(id: string) {
    const room = await this.prisma.conversations.findUnique({ where: { id } });

    if (!room) {
      throw new NotFoundException('ไม่พบห้องสนทนานี้');
    }
    return room;
  }

  async send(id: string, input: SendMessageDto) {
    const room = await this.room(id);
    const where = {
      conversationId: id,
      clientRequestId: input.clientRequestId,
    };
    const existing = await this.prisma.conversation_messages.findMany({
      where,
    });
    let user = existing.find((message) => message.role === 'USER');
    const assistant = existing.find((message) => message.role === 'ASSISTANT');
    if (user && user.content !== input.content) {
      throw new ConflictException(
        'Request ID already used for a different message',
      );
    }
    if (user && assistant)
      return { userMessage: user, assistantMessage: assistant };

    if (!user) {
      user = await this.prisma.conversation_messages.upsert({
        where: {
          conversationId_clientRequestId_role: { ...where, role: 'USER' },
        },
        create: { ...where, role: 'USER', content: input.content },
        update: {},
      });
      if (user.content !== input.content) {
        throw new ConflictException(
          'Request ID already used for a different message',
        );
      }
    }

    const history = await this.prisma.$queryRaw<
      ChatHistoryMessage[]
    >(Prisma.sql`
      WITH recent_turns AS (
        SELECT u."sequence" AS user_sequence, u."content" AS user_content,
          a."sequence" AS assistant_sequence, a."content" AS assistant_content
        FROM "conversation_messages" u
        JOIN "conversation_messages" a ON a."conversationId" = u."conversationId"
          AND a."clientRequestId" = u."clientRequestId" AND a."role" = 'ASSISTANT'
        WHERE u."conversationId" = ${id} AND u."role" = 'USER'
          AND u."sequence" < ${user.sequence} AND a."sequence" < ${user.sequence}
        ORDER BY u."sequence" DESC LIMIT 5
      )
      SELECT role, content FROM (
        SELECT user_sequence AS sequence, 'USER'::"ConversationMessageRole" AS role,
          user_content AS content FROM recent_turns
        UNION ALL
        SELECT assistant_sequence AS sequence, 'ASSISTANT'::"ConversationMessageRole" AS role,
          assistant_content AS content FROM recent_turns
      ) history ORDER BY sequence ASC
    `);
    const result = await this.search.search(
      { question: user.content },
      history,
      room.summary,
    );
    const reply = await this.prisma.$transaction(async (tx) => {
      const message = await tx.conversation_messages.upsert({
        where: {
          conversationId_clientRequestId_role: { ...where, role: 'ASSISTANT' },
        },
        create: {
          ...where,
          role: 'ASSISTANT',
          content: result.answer,
          sources: result.sources as unknown as Prisma.InputJsonValue,
        },
        update: {},
      });
      const current = await tx.conversations.findUniqueOrThrow({
        where: { id },
      });
      await tx.conversations.update({
        where: { id },
        data: {
          title:
            current.title === 'บทสนทนาใหม่'
              ? input.content.slice(0, 60)
              : current.title,
          summary: result.historySummary,
          updatedAt: new Date(),
        },
      });
      return message;
    });
    return { userMessage: user, assistantMessage: reply };
  }
}
