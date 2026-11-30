import { type GetEquipmentTagAvailabilityQuery } from '@/request/dto/equipment-replacement-options.dto';
import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import {
  type Equipment,
  type EquipmentPagination,
  type EquipmentResponse,
  type EquipmentTag,
} from '@/types';
import { PrismaService } from 'prisma/prisma.service';
import { R2Service } from 'src/common/cloudflare/r2.service';
import { formatDateToDDMMYY } from 'src/common/libs/formater/format.date';
import { type GetEquipmentsQueryDto } from './dto/get-equipments-query.dto';
import {
  CreateEquipmentTagValue,
  EquipmentValue,
  UpdateEquipmentTagStatusValue,
} from '@/schemas';
import { RedisService } from '@/redis/redis.service';
import { EquipmentGateway } from './equipment.gateway';
import { Cron } from '@nestjs/schedule';
import { overduePickupWhere } from '@/common/libs/equipment-overdue';
import dayjs from '@/common/libs/day';

@Injectable()
export class EquipmentService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly r2: R2Service,
    private readonly redis: RedisService,
    private readonly EquipmentGateway: EquipmentGateway,
  ) {}

  @Cron('0 9 * * *', { timeZone: 'Asia/Bangkok' })
  async markOverdueBookings() {
    const now = new Date();
    const result = await this.prisma.$transaction(async (tx) => {
      const updated = await tx.equipmentBooking.updateMany({
        where: overduePickupWhere(now),
        data: { status: 'overDue' },
      });
      await tx.equipmentDetail.updateMany({
        where: {
          status: 'picked_up',
          equipmentBookings: { some: { status: 'overDue' } },
        },
        data: { status: 'overDue' },
      });
      return updated;
    });
    if (result.count > 0) {
      await this.redis.delPattern('equipment:*');
      this.EquipmentGateway.notifyEquipmentUpdated();
    }
    return result;
  }

  @Cron('30 16 * * *', { timeZone: 'Asia/Bangkok' })
  async markAfternoonOverdueBookings() {
    return this.markOverdueBookings();
  }

  async create(data: EquipmentValue) {
    const { title, description, totalStock, imageKey, subCategoryId, tagName } =
      data;

    const created = await this.prisma.$transaction(async (tx) => {
      const newEquipment = await tx.equipment.create({
        data: {
          title,
          description,
          mainImage: imageKey,
          status: data.status || 'active',
          category: {
            connect: { id: subCategoryId },
          },
        },
      });

      if (totalStock && totalStock > 0) {
        const namePrefix = tagName || title;
        const tagData = Array.from({ length: totalStock }).map((_, index) => ({
          equipmentId: newEquipment.id,
          tagCode: `${namePrefix.replace(/\s+/g, '').toUpperCase()}#${index + 1}`,
          status: 'available' as const,
        }));

        await tx.equipmentTag.createMany({
          data: tagData,
        });
      }

      return newEquipment;
    });

    await this.redis.delPattern('equipment:*');
    await this.redis.delPattern('category:*');

    this.EquipmentGateway.notifyEquipmentUpdated(created.id);

    return created;
  }

  async findEquipmentCards(equipmentIds: string[]) {
    const ids = [...new Set(equipmentIds)];

    if (!ids.length) return [];

    const equipment = await this.prisma.equipment.findMany({
      where: {
        id: { in: ids },
        status: 'active',
      },
      select: {
        id: true,
        title: true,
        mainImage: true,
        category: {
          select: {
            id: true,
            title: true,
            mainCategory: { select: { id: true, title: true } },
          },
        },
      },
    });
    return equipment.map(({ category, ...item }) => ({
      ...item,
      subCategory: { id: category.id, title: category.title },
      category: category.mainCategory,
    }));
  }

  async updateData(id: string, data: Prisma.EquipmentUpdateInput) {
    const existingEquipment = await this.prisma.equipment.findUnique({
      where: {
        id,
      },
    });

    if (!existingEquipment) {
      throw new NotFoundException('ไม่พบอุปกรณ์นี้ในระบบ');
    }
    const updated = await this.prisma.equipment.update({
      where: { id },
      data,
    });

    await this.redis.delPattern('equipment:*');

    this.EquipmentGateway.notifyEquipmentUpdated(updated.id);

    return updated;
  }

  async searchEquipmentByName(search: string) {
    if (typeof search !== 'string' || !search.trim() || search.length > 120) {
      throw new BadRequestException('คำค้นต้องมี 1–120 ตัวอักษร');
    }
    const normalized = search
      .trim()
      .normalize('NFKC')
      .toLowerCase()
      .replace(/แคนนอน/g, 'canon')
      .replace(/โซนี่/g, 'sony');
    const keywords = [...new Set(normalized.split(/\s+/))];
    const rows = await this.prisma.equipment.findMany({
      where: {
        status: 'active',
        AND: keywords.map((keyword) => ({
          title: { contains: keyword, mode: 'insensitive' as const },
        })),
      },
      select: { id: true, title: true },
      orderBy: [{ title: 'asc' }, { id: 'asc' }],
      take: 6,
    });
    return { candidates: rows.slice(0, 5), hasMore: rows.length > 5 };
  }

  async getMonthlyTagAvailability(equipmentId: string, month: string) {
    if (
      typeof month !== 'string' ||
      month.length !== 7 ||
      !/^[1-9]\d{3}-(0[1-9]|1[0-2])$/.test(month)
    ) {
      throw new BadRequestException('ระบุเดือนในรูปแบบ YYYY-MM');
    }

    const start = dayjs.tz(`${month}-01`);
    const end = start.add(1, 'month');
    const [equipment, overdueBookings] = await Promise.all([
      this.prisma.equipment.findUnique({
        where: { id: equipmentId, status: 'active' },
        select: {
          equipmentTags: {
            where: { status: 'available' },
            orderBy: { tagCode: 'asc' },
            select: {
              id: true,
              tagCode: true,
              equipmentBookings: {
                where: {
                  status: { in: ['approved', 'picked_up'] },
                  bookingDate: { lt: end.toDate() },
                  returnDate: { gte: start.toDate() },
                },
                select: { bookingDate: true, returnDate: true },
              },
            },
          },
        },
      }),
      this.prisma.equipmentBooking.findMany({
        where: {
          equipmentId,
          OR: [{ status: 'overDue' }, overduePickupWhere()],
        },
        select: { equipmentTagId: true },
        distinct: ['equipmentTagId'],
      }),
    ]);
    if (!equipment) {
      throw new NotFoundException('ไม่พบอุปกรณ์');
    }

    const overdueTagIds = new Set(
      overdueBookings.map((booking) => booking.equipmentTagId),
    );
    const tags = equipment.equipmentTags.map(({ id, tagCode }) => ({
      id,
      tagCode,
    }));
    const days = Array.from({ length: start.daysInMonth() }, (_, index) => {
      const day = start.add(index, 'day');
      const dayStart = day.toDate();
      const nextDayStart = day.add(1, 'day').toDate();
      const availableTagIds = equipment.equipmentTags
        .filter(
          (tag) =>
            !overdueTagIds.has(tag.id) &&
            !tag.equipmentBookings.some(
              (booking) =>
                booking.bookingDate < nextDayStart &&
                booking.returnDate >= dayStart,
            ),
        )
        .map((tag) => tag.id);

      return {
        date: day.format('YYYY-MM-DD'),
        availableQty: availableTagIds.length,
      };
    });

    return { equipmentId, month, tags, days };
  }

  async getTagAvailability(query: GetEquipmentTagAvailabilityQuery) {
    const { borrowDate, endDate } = query;
    if (
      !(borrowDate instanceof Date) ||
      !(endDate instanceof Date) ||
      !Number.isFinite(borrowDate.getTime()) ||
      !Number.isFinite(endDate.getTime()) ||
      borrowDate > endDate
    ) {
      throw new BadRequestException('ช่วงวันที่ยืมและคืนอุปกรณ์ไม่ถูกต้อง');
    }

    const search = query.search?.trim();
    const page = query.page ?? 1;
    const take = 10;
    const where: Prisma.EquipmentWhereInput = {
      status: 'active',
      ...(query.equipmentId ? { id: query.equipmentId } : {}),
      ...(search
        ? {
            OR: [
              { title: { contains: search, mode: 'insensitive' as const } },
              {
                equipmentTags: {
                  some: {
                    tagCode: {
                      contains: search,
                      mode: 'insensitive' as const,
                    },
                  },
                },
              },
            ],
          }
        : {}),
      ...(query.categoryId
        ? {
            category: {
              mainCategoryId: query.categoryId,
            },
          }
        : {}),
    };
    const [totalCount, equipment] = await Promise.all([
      this.prisma.equipment.count({ where }),
      this.prisma.equipment.findMany({
        where,
        skip: (page - 1) * take,
        take,
        select: {
          id: true,
          title: true,
          mainImage: true,
          description: true,
          equipmentTags: {
            orderBy: { tagCode: 'asc' },
            select: {
              id: true,
              tagCode: true,
              status: true,
              equipmentBookings: {
                where: {
                  OR: [
                    {
                      status: { in: ['approved', 'picked_up'] },
                      bookingDate: { lte: endDate },
                      returnDate: { gte: borrowDate },
                    },
                    { status: 'overDue' },
                    overduePickupWhere(),
                  ],
                },
                select: { id: true },
                take: 1,
              },
            },
          },
        },
        orderBy: [{ title: 'asc' }, { id: 'asc' }],
      }),
    ]);

    const data = equipment.map((item) => {
      const equipmentTags = item.equipmentTags.map(
        ({ equipmentBookings, ...tag }) => ({
          ...tag,
          available:
            tag.status === 'available' && equipmentBookings.length === 0,
        }),
      );
      const availableQty = equipmentTags.filter((tag) => tag.available).length;
      return {
        ...item,
        equipmentTags,
        totalStock: equipmentTags.length,
        availableQty,
        isAvailable: availableQty > 0,
      };
    });
    return {
      data,
      meta: {
        totalCount,
        page,
        totalPage: Math.ceil(totalCount / take),
        limit: take,
      },
    };
  }


  async getEquipmentTag(equipmentId: string): Promise<EquipmentTag[]> {
    const cacheKey = `equipment:tag:${equipmentId}`;

    const cacheData = await this.redis.get<EquipmentTag[]>(cacheKey);

    if (cacheData) {
      return cacheData;
    }

    const equipmentTag = await this.prisma.equipmentTag.findMany({
      where: {
        equipmentId,
      },
    });

    equipmentTag.toSorted((a, b) =>
      a.tagCode.localeCompare(b.tagCode, undefined, { numeric: true }),
    );

    await this.redis.set(cacheKey, equipmentTag, 60);

    return equipmentTag;
  }

  async createEquipmentTag(data: CreateEquipmentTagValue) {
    const { equipmentId, status } = data;

    const equipment = await this.prisma.equipment.findUnique({
      where: {
        id: equipmentId,
      },
      select: {
        id: true,
        title: true,
        equipmentTags: {
          select: {
            tagCode: true,
          },
        },
      },
    });

    if (!equipment) {
      throw new NotFoundException('ไม่พบอุปกรณ์นี้ในระบบ');
    }

    let prefix = equipment.title
      ? equipment.title.replace(/\s+/g, '').toUpperCase()
      : 'TAG';

    let maxNumber = 0;

    for (const tag of equipment.equipmentTags) {
      const match = tag.tagCode.match(/^(.*)[#-](\d+)$/);

      if (match) {
        prefix = match[1];
        const num = parseInt(match[2], 10);
        if (num > maxNumber) maxNumber = num;
      }
    }

    const nextNumber = maxNumber + 1;

    const newTagCode = `${prefix}#${nextNumber}`;

    const created = await this.prisma.equipmentTag.create({
      data: {
        equipmentId,
        status,
        tagCode: newTagCode,
      },
    });

    await this.redis.delPattern('equipment:*');

    this.EquipmentGateway.notifyEquipmentUpdated(created.equipmentId);

    return created;
  }

  async updateEquipmentTagStatus(
    id: string,
    data: UpdateEquipmentTagStatusValue,
  ) {
    const existingTag = await this.prisma.equipmentTag.findUnique({
      where: { id },
    });

    if (!existingTag) {
      throw new NotFoundException('ไม่พบแท็กอุปกรณ์นี้');
    }

    if (existingTag.status === data.status) {
      throw new BadRequestException('สถานะเดิม กรุณาเลือกสถานะอื่น');
    }

    const updated = await this.prisma.equipmentTag.update({
      where: { id },
      data: { status: data.status },
    });

    await this.redis.delPattern('equipment:*');

    this.EquipmentGateway.notifyEquipmentUpdated(updated.equipmentId);

    return updated;
  }

  async deleteEquipmentTag(id: string) {
    const existingTag = await this.prisma.equipmentTag.findUnique({
      where: { id },
    });

    if (!existingTag) {
      throw new NotFoundException('ไม่พบแท็กอุปกรณ์นี้');
    }

    if (existingTag.status === 'borrowed') {
      throw new BadRequestException(
        'ไม่สามารถลบแท็กอุปกรณ์ที่กำลังถูกยืมอยู่ได้',
      );
    }

    const deleted = await this.prisma.equipmentTag.delete({
      where: { id },
    });

    await this.redis.delPattern('equipment:*');

    this.EquipmentGateway.notifyEquipmentUpdated(deleted.equipmentId);

    return deleted;
  }

  async getEquipmentTagAvailable(equipmentId: string) {
    return await this.prisma.equipmentTag.count({
      where: {
        equipmentId,
        status: 'available',
      },
    });
  }

  async getEquipments(params: {
    skip?: number;
    limit?: number;
    where?: Prisma.EquipmentWhereInput;
    orderBy?:
      | Prisma.EquipmentOrderByWithRelationInput
      | Prisma.EquipmentOrderByWithRelationInput[];
  }): Promise<EquipmentPagination[]> {
    const { skip, limit, where, orderBy } = params;

    const equipments = await this.prisma.equipment.findMany({
      skip,
      take: limit,
      where,
      orderBy,
      include: {
        equipmentTags: true,
        category: {
          select: {
            title: true,
            id: true,
            mainCategory: {
              select: { id: true, title: true },
            },
          },
        },
      },
    });

    return equipments.map(
      ({
        id,
        mainImage,
        title,
        description,
        status,
        equipmentTags,
        updatedAt,
        category,
        borrowedQty,
      }) => {
        const mainCategoryTitle = category.mainCategory.title;
        const mainCategoryId = category.mainCategory.id;
        const totalStock = equipmentTags.length;
        const availableQty = equipmentTags.filter(
          (tag) => tag.status === 'available',
        ).length;
        const equipmentTagsSorted = equipmentTags.toSorted((a, b) =>
          a.tagCode.localeCompare(b.tagCode, undefined, { numeric: true }),
        );

        return {
          id,
          mainImage,
          title,
          description,
          totalStock,
          borrowedQty,
          availableQty,
          status,
          updatedAt: formatDateToDDMMYY(updatedAt),
          subCategory: {
            id: category.id,
            title: category.title,
          },
          mainCategory: {
            id: mainCategoryId,
            title: mainCategoryTitle,
          },
          equipmentTags: equipmentTagsSorted,
        };
      },
    );
  }

  async getEquipmentById(id: string) {
    return await this.prisma.equipment.findUnique({ where: { id } });
  }

  async getEquipmentByCategoryId(
    where: Prisma.EquipmentCategoryWhereUniqueInput,
  ) {
    const cacheKey = `equipment:category:${where.id ?? JSON.stringify(where)}`;

    const cacheData = await this.redis.get<Equipment[]>(cacheKey);
    if (cacheData) {
      return cacheData;
    }

    const data = await this.prisma.equipmentCategory.findUnique({
      where,
      select: {
        id: true,
        title: true,
        mainImage: true,
        equipmentSubCategories: {
          select: {
            id: true,
            title: true,
            status: true,
            equipment: {
              select: {
                id: true,
                title: true,
                mainImage: true,
                description: true,
                status: true,
                subCategoryId: true,
                equipmentTags: true,
                borrowedQty: true,
              },
            },
          },
        },
      },
    });

    if (!data) return { category: null };

    const equipmentSubCategories = data.equipmentSubCategories.map(
      (subCategory) => {
        const equipments = subCategory.equipment.map((eq) => ({
          ...eq,
          totalStock: eq.equipmentTags.length,
          borrowedQty: eq.borrowedQty,
          availableQty: eq.equipmentTags.filter(
            (tag) => tag.status === 'available',
          ).length,
        }));
        return {
          ...subCategory,
          equipment: equipments,
        };
      },
    );

    const result = {
      category: {
        ...data,
        equipmentSubCategories,
      },
    };

    await this.redis.set(cacheKey, result, 300);

    return result;
  }

  async getPaginatedEquipment(query: GetEquipmentsQueryDto) {
    const cacheKey = `equipment:list:${JSON.stringify(query)}`;

    const cacheData = await this.redis.get<EquipmentResponse>(cacheKey);
    if (cacheData) {
      return cacheData;
    }

    const {
      status,
      categoryId,
      mainCateId,
      subCategoryId,
      page = 1,
      limit = 10,
      totalStock = 'desc',
      search,
    } = query;

    const where: Prisma.EquipmentWhereInput = {};
    const orderBy: Prisma.EquipmentOrderByWithRelationInput[] = [
      {
        category: {
          title: 'asc',
        },
      },
    ];

    if (status) where.status = status;

    if (search && search.length > 0) {
      where.OR = [{ title: { contains: search, mode: 'insensitive' } }];
    }
    if (categoryId && categoryId.length > 0) {
      where.category = {
        mainCategoryId: { in: categoryId },
      };
    }
    if (mainCateId) {
      where.category = { mainCategoryId: mainCateId };
    }

    if (subCategoryId && subCategoryId.length > 0) {
      where.subCategoryId = { in: subCategoryId };
    }

    if (totalStock) {
      orderBy.push({
        equipmentTags: {
          _count: totalStock,
        },
      });
    }

    const skip = (page - 1) * limit;
    orderBy.push({ id: 'asc' });

    const [equipments, totalCount] = await Promise.all([
      this.getEquipments({ skip, limit, where, orderBy }),
      this.equipmentCount(where),
    ]);

    const result: EquipmentResponse = {
      data: equipments,
      meta: {
        totalCount,
        page,
        totalPage: Math.ceil(totalCount / limit),
      },
    };

    await this.redis.set(cacheKey, result, 120);

    return result;
  }

  async equipmentCount(where?: Prisma.EquipmentWhereInput) {
    return await this.prisma.equipment.count({ where });
  }

  async updateEquipmentStatus(id: string, data: Prisma.EquipmentUpdateInput) {
    const equipment = await this.prisma.equipment.findUnique({ where: { id } });

    if (!equipment) {
      throw new NotFoundException('ไม่พบอุปกรณ์นี้');
    }

    if (equipment.status === data.status) {
      throw new BadRequestException(
        'คุณทำการอัพเดต สถานะเดิม กรุณาเลือกอุปกรณ์อื่น',
      );
    }

    const update = await this.prisma.equipment.update({ where: { id }, data });

    await this.redis.delPattern('equipment:*');

    this.EquipmentGateway.notifyEquipmentUpdated(update.id);

    return update;
  }

  async deleteEquipment(id: string) {
    const existingEquipment = await this.prisma.equipment.findUnique({
      where: {
        id,
      },
      select: {
        mainImage: true,
        equipmentTags: true,
      },
    });

    if (!existingEquipment) {
      throw new NotFoundException('ไม่พบอุปกรณ์นี้');
    }

    const hasBorrowTag = existingEquipment.equipmentTags.some(
      (tag) => tag.status === 'borrowed',
    );

    if (hasBorrowTag) {
      throw new BadRequestException(
        'ไม่สามารถลบอุปกรณ์ที่มีแท็กกำลังถูกยืมอยู่ได้',
      );
    }
    const updated = await this.prisma.equipment.delete({ where: { id } });

    if (existingEquipment.mainImage) {
      await this.r2.deleteObject(existingEquipment.mainImage);
    }

    await this.redis.delPattern('equipment:*');
    await this.redis.delPattern('category:*');

    this.EquipmentGateway.notifyEquipmentUpdated(updated.id);

    return updated;
  }

  async getTotalStock(equipmentId: string): Promise<number> {
    return this.prisma.equipmentTag.count({
      where: {
        equipmentId,
      },
    });
  }

  async getBorrowedEquipment(equipmentId: string): Promise<number> {
    return this.prisma.equipmentTag.count({
      where: {
        equipmentId,
        status: 'borrowed',
      },
    });
  }
}
