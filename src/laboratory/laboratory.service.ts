import {
  BadRequestException,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { Prisma, TimeSlot } from '@prisma/client';
import { PrismaService } from 'prisma/prisma.service';
import { type GetLabAvailableQueryDto } from './dto/get-lab-available-query.dto';
import { type GetLaboratoryQueryDto } from './dto/get-laboratory-query.dto';
import { formatDateToDDMMYY } from 'src/common/libs/formater/format.date';
import { R2Service } from 'src/common/cloudflare/r2.service';
import { Cron, CronExpression } from '@nestjs/schedule';
import { RedisService } from '@/redis/redis.service';
import { LaboratoryGateway } from './laboratory.gateway';
import dayjs from '@/common/libs/day';

@Injectable()
export class LaboratoryService {
  private readonly logger = new Logger(LaboratoryService.name);
  constructor(
    private readonly prisma: PrismaService,
    private readonly r2: R2Service,
    private readonly redis: RedisService,
    private readonly laboratorySocket: LaboratoryGateway,
  ) {}

  async create(data: Prisma.LaboratoryCreateInput) {
    const created = await this.prisma.laboratory.create({ data });

    await this.redis.delPattern('laboratory:*');

    this.laboratorySocket.notifyLaboratory(created.id);

    return created;
  }

  async update(id: string, data: Prisma.LaboratoryUpdateInput) {
    const existingLab = await this.findOne(id);

    if (!existingLab) {
      throw new NotFoundException('ไม่พบห้องนี้');
    }

    if (typeof data.labCode === 'string') {
      const duplicatedLab = await this.prisma.laboratory.findFirst({
        where: { labCode: data.labCode, NOT: { id } },
      });

      if (duplicatedLab) {
        throw new BadRequestException('ห้องนี้มีอยู่แล้ว กรุณากรอกห้องอื่น');
      }
    }

    const result = await this.prisma.laboratory.update({
      where: { id: existingLab.id },
      data,
    });

    await this.redis.delPattern('laboratory:*');

    this.laboratorySocket.notifyLaboratory(result.id);

    return result;
  }

  async getConflictLabs(bookingDate?: Date, slot?: TimeSlot) {
    if (!bookingDate || !slot) return;

    const conflic = await this.prisma.labBooking.findMany({
      where: {
        slot: {
          in:
            slot === 'full_day'
              ? ['morning', 'afternoon', 'full_day']
              : [slot, 'full_day'],
        },
        bookingDate,
        status: {
          in: ['approved', 'used'],
        },
      },
      select: {
        laboratoryId: true,
      },
    });

    return conflic;
  }

  async checkBusyLab(
    labId: string,
    bookingDate: Date,
    slot: TimeSlot | TimeSlot[],
  ) {
    const slots = Array.isArray(slot) ? slot : [slot];
    const conflictingSlot: TimeSlot[] = slots.includes('full_day')
      ? ['morning', 'afternoon', 'full_day']
      : [...slots, 'full_day'];

    const conflic = await this.prisma.labBooking.findFirst({
      where: {
        laboratoryId: labId,
        bookingDate,
        slot: { in: conflictingSlot },
        status: { in: ['approved', 'used'] },
      },
    });

    return conflic;
  }

  async getLaboratory() {
    const cacheKey = `laboratory:all`;

    const cacheData = await this.redis.get(cacheKey);

    if (cacheData) {
      return cacheData;
    }

    const labs = await this.prisma.laboratory.findMany({
      select: {
        id: true,
        name: true,
        image: true,
        status: true,
        labCode: true,
      },
    });

    await this.redis.set(cacheKey, labs, 600);

    return labs;
  }

  async getLaboratoryWithAvailable(query: GetLabAvailableQueryDto) {
    const { bookingDate, slot } = query;

    const busyLabs = await this.getConflictLabs(bookingDate, slot);

    const busyLabIds = new Set(busyLabs?.map((b) => b.laboratoryId));

    const labs = await this.prisma.laboratory.findMany({
      select: {
        id: true,
        name: true,
        image: true,
        status: true,
        labCode: true,
      },
    });

    return labs.map((lab) => ({
      ...lab,
      isAvailable: !busyLabIds.has(lab.id),
    }));
  }

  async updateStatus(id: string, data: Prisma.LaboratoryUpdateInput) {
    const existingLaboratory = await this.findOne(id);

    if (!existingLaboratory) {
      throw new NotFoundException('ไม่พบห้องนี้');
    }

    if (existingLaboratory.status === data.status) {
      throw new BadRequestException('กรุณาเลือกสถานะใหม่');
    }

    const updated = await this.prisma.laboratory.update({
      where: { id },
      data,
    });

    await this.redis.delPattern('laboratory:*');

    this.laboratorySocket.notifyLaboratory(updated.id);

    return updated;
  }

  async laboratoryCount(where: Prisma.LaboratoryWhereInput) {
    return await this.prisma.laboratory.count({ where });
  }

  async getPaginatedLab(query: GetLaboratoryQueryDto) {
    const { search, status, page = 1, limit = 10 } = query;

    const cacheKey = `laboratory:list:${JSON.stringify(query)}`;

    const cacheData = await this.redis.get(cacheKey);

    if (cacheData) {
      return cacheData;
    }

    const where: Prisma.LaboratoryWhereInput = {};

    if (status) {
      where.status = status;
    }

    if (search) {
      where.OR = [
        { name: { contains: search, mode: 'insensitive' } },
        { labCode: { contains: search, mode: 'insensitive' } },
      ];
    }

    const skip = (page - 1) * limit;

    const [labs, totalCount] = await Promise.all([
      this.findAll({ skip, limit, where }),
      this.laboratoryCount(where),
    ]);

    const result = {
      data: labs,
      meta: {
        totalCount,
        page,
        totalPage: Math.ceil(totalCount / limit),
      },
    };

    await this.redis.set(cacheKey, result, 400);

    return result;
  }

  async getMonthlyLaboratoryAvailable(laboratoryId: string, month: string) {
    if (
      typeof month !== 'string' ||
      month.length !== 7 ||
      !/^[1-9]\d{3}-(0[1-9]|1[0-2])$/.test(month)
    ) {
      throw new BadRequestException('ระบุเดือนในรูปแบบ YYYY-MM');
    }

    const start = dayjs.tz(`${month}-01`);
    const end = start.add(1, 'month');
    const laboratoryAvailable = await this.prisma.laboratory.findUnique({
      where: {
        id: laboratoryId,
        status: 'active',
      },
      select: {
        labBookings: {
          where: {
            status: { in: ['approved', 'used'] },
            bookingDate: {
              gte: start.toDate(),
              lt: end.toDate(),
            },
          },
          select: {
            bookingDate: true,
            slot: true,
          },
        },
      },
    });

    if (!laboratoryAvailable) {
      throw new NotFoundException('ไม่พบห้องปฏิบัติการ');
    }

    const days = Array.from({ length: start.daysInMonth() }, (_, index) => {
      const day = start.add(index, 'day');
      const dayStart = day.toDate();
      const nextDayStart = day.add(1, 'day').toDate();
      const busySlots = new Set(
        laboratoryAvailable.labBookings
          .filter(
            (booking) =>
              booking.bookingDate >= dayStart &&
              booking.bookingDate < nextDayStart,
          )
          .map((booking) => booking.slot),
      );

      const availableSlots = [TimeSlot.morning, TimeSlot.afternoon].filter(
        (slot) => !busySlots.has('full_day') && !busySlots.has(slot),
      );
      return {
        date: day.format('YYYY-MM-DD'),
        availableSlots,
        availableQty: availableSlots.length,
      };
    });

    return { laboratoryId, month, days };
  }

  async findAll(params: {
    skip?: number;
    limit?: number;
    where?: Prisma.LaboratoryWhereInput;
  }) {
    const { skip, limit, where } = params;

    const labs = await this.prisma.laboratory.findMany({
      skip,
      take: limit,
      where,
      select: {
        id: true,
        name: true,
        totalBorrowed: true,
        labCode: true,
        image: true,
        updatedAt: true,
        status: true,
      },
      orderBy: { labCode: 'asc' },
    });

    return labs.map((lab) => {
      return {
        ...lab,
        updatedAt: formatDateToDDMMYY(lab.updatedAt),
      };
    });
  }
  async findOne(id: string) {
    return await this.prisma.laboratory.findUnique({ where: { id } });
  }

  async delete(id: string) {
    const existingLaboratory = await this.findOne(id);

    if (!existingLaboratory) {
      throw new NotFoundException('ไม่พบห้องนี้');
    }

    if (existingLaboratory.image) {
      await this.r2.deleteObject(existingLaboratory.image);
    }

    const deleted = await this.prisma.laboratory.delete({ where: { id } });

    await this.redis.delPattern('laboratory:*');

    this.laboratorySocket.notifyLaboratory(deleted.id);

    return deleted;
  }
  @Cron(CronExpression.EVERY_DAY_AT_5AM)
  async handleCleanupLab() {
    this.logger.log('Starting cleanup process...');
    const result = await this.prisma.labBooking.updateMany({
      where: {
        expiresAt: {
          lt: new Date(),
        },
        status: 'pending_teacher',
      },
      data: {
        status: 'expired',
      },
    });
    this.logger.log(
      `Cleanup finished. Removed ${result.count} expired bookings.`,
    );
  }
}
