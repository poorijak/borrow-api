import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { isISO8601, isUUID } from 'class-validator';
import type OpenAI from 'openai';
import { EquipmentService } from '../equipment/equipment.service';
import type { SearchMatch } from './search.types';

export interface ChatbotToolContext {
  equipmentIds: Set<string>;
  sources: Map<string, SearchMatch>;
  retrieveDocuments: (question: string) => Promise<SearchMatch[]>;
}

export const CHATBOT_TOOLS: OpenAI.Chat.Completions.ChatCompletionTool[] = [
  {
    type: 'function',
    function: {
      name: 'search_equipment',
      description:
        'ค้นหาอุปกรณ์ที่เปิดใช้งานจากชื่อหรือรุ่น คืน ID และชื่อจริง หากมีหลายรุ่นกำกวมให้ถามผู้ใช้เลือก ห้ามสร้าง ID เอง',
      parameters: {
        type: 'object',
        properties: {
          search: {
            type: 'string',
            description:
              'เฉพาะชื่ออุปกรณ์ เช่น แคนนอน R6 ไม่รวมคำถามหรือวันที่',
          },
        },
        required: ['search'],
        additionalProperties: false,
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'check_equipment_availability',
      description:
        'ตรวจจำนวนและ tag ที่ว่างตาม booking จริง ต้องใช้ ID จาก search_equipment ในรอบการตอบนี้ และทราบวันยืม–คืนก่อน',
      parameters: {
        type: 'object',
        properties: {
          equipmentId: { type: 'string' },
          borrowDate: {
            type: 'string',
            description:
              'ISO 8601 พร้อม timezone เช่น 2026-11-25T09:00:00+07:00',
          },
          endDate: {
            type: 'string',
            description:
              'ISO 8601 พร้อม timezone เช่น 2026-11-27T17:00:00+07:00',
          },
        },
        required: ['equipmentId', 'borrowDate', 'endDate'],
        additionalProperties: false,
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'search_documents',
      description:
        'ค้นคู่มือสำหรับสเปก วิธีใช้ หรือกฎ ใช้ร่วมกับการตรวจอุปกรณ์ได้ ห้ามใช้เอกสารยืนยันจำนวนว่างปัจจุบัน',
      parameters: {
        type: 'object',
        properties: { question: { type: 'string' } },
        required: ['question'],
        additionalProperties: false,
      },
    },
  },
];

@Injectable()
export class ChatbotToolsService {
  constructor(private readonly equipment: EquipmentService) {}

  async execute(
    name: string,
    argumentsJson: string,
    context: ChatbotToolContext,
  ): Promise<unknown> {
    let args: unknown;
    try {
      if (argumentsJson.length > 16_000) throw new Error();
      args = JSON.parse(argumentsJson);
    } catch {
      throw new BadRequestException(
        'Arguments ต้องเป็น JSON object ที่ถูกต้อง',
      );
    }
    if (!args || typeof args !== 'object' || Array.isArray(args)) {
      throw new BadRequestException('Arguments ต้องเป็น object');
    }
    const values = args as Record<string, unknown>;

    switch (name) {
      case 'search_equipment': {
        this.allowKeys(values, ['search']);
        const result = await this.equipment.searchEquipmentByName(
          this.text(values.search, 120),
        );
        result.candidates.forEach((item) => context.equipmentIds.add(item.id));
        return result;
      }
      case 'check_equipment_availability': {
        this.allowKeys(values, ['equipmentId', 'borrowDate', 'endDate']);
        const equipmentId = this.text(values.equipmentId, 36);
        if (!isUUID(equipmentId) || !context.equipmentIds.has(equipmentId)) {
          throw new BadRequestException(
            'ต้องค้นหาอุปกรณ์แล้วใช้ ID จากผล search_equipment ก่อน',
          );
        }
        const borrowDate = this.date(values.borrowDate);
        const endDate = this.date(values.endDate);
        if (borrowDate > endDate)
          throw new BadRequestException('วันคืนต้องไม่ก่อนวันยืม');
        const result = await this.equipment.getTagAvailability({
          equipmentId,
          borrowDate,
          endDate,
          page: 1,
        });
        const item = result.data[0];
        if (!item || item.id !== equipmentId)
          throw new NotFoundException('ไม่พบอุปกรณ์ที่เปิดใช้งาน');
        const availableTags = item.equipmentTags.filter((tag) => tag.available);
        return {
          equipmentId: item.id,
          title: item.title,
          borrowDate: borrowDate.toISOString(),
          endDate: endDate.toISOString(),
          timeZone: 'Asia/Bangkok',
          checkedAt: new Date().toISOString(),
          totalStock: item.totalStock,
          availableQty: item.availableQty,
          availableTags: availableTags
            .slice(0, 20)
            .map((tag) => ({ id: tag.id, tagCode: tag.tagCode })),
          hasMoreTags: availableTags.length > 20,
        };
      }
      case 'search_documents': {
        this.allowKeys(values, ['question']);
        const matches = await context.retrieveDocuments(
          this.text(values.question, 4000),
        );
        matches.forEach((match) => context.sources.set(match.chunkId, match));
        return { matches };
      }
      default:
        throw new BadRequestException('ไม่รองรับ tool นี้');
    }
  }

  private allowKeys(args: Record<string, unknown>, keys: string[]) {
    if (Object.keys(args).some((key) => !keys.includes(key)))
      throw new BadRequestException('Arguments มี field ที่ไม่รองรับ');
  }

  private text(value: unknown, max: number): string {
    if (typeof value !== 'string' || !value.trim() || value.length > max)
      throw new BadRequestException('Arguments ไม่ถูกต้องหรือยาวเกินกำหนด');
    return value.trim();
  }

  private date(value: unknown): Date {
    const text = this.text(value, 64);
    if (
      !isISO8601(text, { strict: true }) ||
      !/T.*(?:Z|[+-]\d{2}:\d{2})$/.test(text)
    ) {
      throw new BadRequestException(
        'วันที่ต้องเป็น ISO 8601 พร้อมเวลาและ timezone',
      );
    }
    const date = new Date(text);
    if (!Number.isFinite(date.getTime()))
      throw new BadRequestException('วันที่ไม่ถูกต้อง');
    return date;
  }
}
