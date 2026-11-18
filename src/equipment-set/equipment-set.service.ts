import { RedisService } from '@/redis/redis.service';
import { R2Service } from '@/common/cloudflare/r2.service';
import {
  AddEquipmentInSetValue,
  EquipmentSetVale,
} from '@/schemas/equipment-set.schema';
import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from 'prisma/prisma.service';

import { type EquipmentSet, type EquipmentSetResponse } from '@/types';
import { formatDateToDDMMYY } from 'src/common/libs/formater/format.date';
import { type GetEquipmentSetAvailableQuery } from './dto/get-equipment-set-available-query.dto';
import { type GetEquipmentSetQueryDto } from './dto/get-equipment-set-query.dto';
import { EquipmentSetGateway } from './equipment-set.gateway';

export type GetEquipmentSetsParams = {
  skip?: number;
  limit?: number;
  where?: Prisma.EquipmentSetWhereInput;
};

@Injectable()
export class EquipmentSetService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly equipmentSetGateway: EquipmentSetGateway,
    private readonly redis: RedisService,
    private readonly r2: R2Service,
  ) {}

  async create(data: EquipmentSetVale) {
    const { title, description, equipmentSetItem, imageKey } = data;

    const existingSet = await this.prisma.equipmentSet.findUnique({
      where: { title },
    });

    if (existingSet) {
      throw new BadRequestException('ชื่อเซ็ตอุปกรณ์นี้มีอยู่ในระบบแล้ว');
    }

    if (!equipmentSetItem || equipmentSetItem.length === 0) {
      throw new BadRequestException('กรุณาเลือกอุปกรณ์ในชุดอุปกรณ์');
    }

    const equipmentIds = equipmentSetItem.map((item) => item.equipmentId);
    const existingEquipments = await this.prisma.equipment.findMany({
      where: { id: { in: equipmentIds } },
      select: { id: true },
    });

    if (existingEquipments.length !== equipmentIds.length) {
      throw new BadRequestException('มีอุปกรณ์บางรายการที่ไม่มีอยู่ในระบบ');
    }

    const created = await this.prisma.$transaction(async (tx) => {
      const newEquipmentSet = await tx.equipmentSet.create({
        data: {
          title,
          description,
          mainImage: imageKey || '',
          equipmentSetItems: {
            create: equipmentSetItem.map((item) => ({
              equipmentId: item.equipmentId,
              quantity: item.quantity,
            })),
          },
        },
        include: {
          equipmentSetItems: {
            include: {
              equipment: true,
            },
          },
        },
      });

      return newEquipmentSet;
    });

    await this.redis.delPattern('equipment-set:*');
    this.equipmentSetGateway.notifyEquipmentSetUpdated(created.id);

    return created;
  }

  async getEquipmentSetsAvailable(query: GetEquipmentSetAvailableQuery) {
    const { bookingDate, returnDate } = query;

    const equipmentSetList = await this.prisma.equipmentSet.findMany({
      where: { status: 'active' },
      include: {
        equipmentSetItems: {
          include: {
            equipment: {
              include: {
                equipmentTags: true,
              },
            },
          },
        },
      },
    });

    const allEquipmentIds = [
      ...new Set(
        equipmentSetList.flatMap((set) =>
          set.equipmentSetItems.map((item) => item.equipmentId),
        ),
      ),
    ];

    const conflictBookings = await this.prisma.equipmentBooking.findMany({
      where: {
        equipment: { id: { in: allEquipmentIds } },
        status: { in: ['approved', 'picked_up'] },
        bookingDate: { lte: returnDate },
        returnDate: { gte: bookingDate },
      },
      select: { equipmentTagId: true },
    });

    const busyTagIds = new Set(conflictBookings.map((b) => b.equipmentTagId));

    return equipmentSetList.map((set) => {
      const itemsWithAvailability = set.equipmentSetItems.map((item) => {
        const availableQty = item.equipment.equipmentTags.filter(
          (tag) => tag.status === 'available' && !busyTagIds.has(tag.id),
        ).length;

        return {
          equipmentId: item.equipmentId,
          quantity: item.quantity,
          availableQty,
          isItemAvailable: availableQty >= item.quantity,
          equipment: {
            id: item.equipment.id,
            title: item.equipment.title,
            mainImage: item.equipment.mainImage,
            status: item.equipment.status,
          },
        };
      });

      const isAvailable = itemsWithAvailability.every(
        (item) => item.isItemAvailable,
      );

      return {
        id: set.id,
        title: set.title,
        description: set.description,
        mainImage: set.mainImage,
        status: set.status,
        isAvailable,
        equipmentSetItems: itemsWithAvailability,
      };
    });
  }
  async getEquipmentSets(
    params: GetEquipmentSetsParams,
  ): Promise<EquipmentSet[]> {
    const { skip, limit, where } = params;

    const equipmentSets = await this.prisma.equipmentSet.findMany({
      skip,
      take: limit,
      where,
      include: {
        equipmentSetItems: {
          select: {
            id: true,
            setId: true,
            equipmentId: true,
            quantity: true,
            equipment: {
              include: {
                category: {
                  select: {
                    id: true,
                    title: true,
                    mainCategory: {
                      select: { id: true, title: true },
                    },
                  },
                },
              },
            },
          },
        },
      },
    });

    return equipmentSets.map(
      ({
        id,
        title,
        description,
        mainImage,
        status,
        createdAt,
        updatedAt,
        equipmentSetItems,
      }) => {
        const totalQuantity = equipmentSetItems.reduce(
          (acc, item) => acc + item.quantity,
          0,
        );

        return {
          id,
          title,
          description,
          mainImage,
          status,
          createdAt: formatDateToDDMMYY(createdAt),
          updatedAt: formatDateToDDMMYY(updatedAt),
          equipmentSetItems: equipmentSetItems.map((item) => ({
            id: item.id,
            setId: item.setId,
            equipmentId: item.equipmentId,
            quantity: item.quantity,
            equipment: {
              id: item.equipment.id,
              title: item.equipment.title,
              mainImage: item.equipment.mainImage,
              description: item.equipment.description,
              status: item.equipment.status,
              subCategory: {
                id: item.equipment.category.id,
                title: item.equipment.category.title,
              },
              mainCategory: {
                id: item.equipment.category.mainCategory.id,
                title: item.equipment.category.mainCategory.title,
              },
            },
          })),
          totalQuantity,
        };
      },
    );
  }

  async getEquipmentSetCount(where?: Prisma.EquipmentSetWhereInput) {
    return await this.prisma.equipmentSet.count({ where });
  }

  async getEquipmentPaginated(query: GetEquipmentSetQueryDto) {
    const cacheKey = `equipment-set:list:${JSON.stringify(query)}`;

    const cacheData = await this.redis.get<EquipmentSetResponse>(cacheKey);

    if (cacheData) {
      return cacheData;
    }

    const { status, search, limit = 10, page = 1 } = query;

    const where: Prisma.EquipmentSetWhereInput = {};

    if (status) where.status = status;

    if (search && search.length > 0) {
      where.OR = [{ title: { contains: search, mode: 'insensitive' } }];
    }

    const skip = (page - 1) * limit;

    const [set, totalCount] = await Promise.all([
      this.getEquipmentSets({ skip, limit, where }),
      this.getEquipmentSetCount(where),
    ]);

    const result: EquipmentSetResponse = {
      data: set,
      meta: {
        totalCount,
        page,
        totalPage: Math.ceil(totalCount / limit),
      },
    };

    await this.redis.set(cacheKey, result, 300);

    return result;
  }

  async updateEquipmentSetDetails(data: EquipmentSetVale) {
    const { imageKey, title, description, equipmentSetId } = data;

    const existingEquipmentSet = await this.prisma.equipmentSet.findUnique({
      where: {
        id: equipmentSetId,
      },
    });

    if (!existingEquipmentSet) {
      throw new NotFoundException('ไม่พบเซ็ตอุปกรณ์นี้');
    }

    const updated = await this.prisma.equipmentSet.update({
      where: {
        id: existingEquipmentSet.id,
      },
      data: {
        title,
        description,
        mainImage: imageKey,
      },
    });

    await this.redis.delPattern('equipment-set:*');
    this.equipmentSetGateway.notifyEquipmentSetUpdated(updated.id);

    return updated;
  }

  async updateEquipmentSetStatus(
    id: string,
    data: Prisma.EquipmentSetUpdateInput,
  ) {
    const existingEquipmentSet = await this.prisma.equipmentSet.findUnique({
      where: { id },
    });

    if (!existingEquipmentSet) {
      throw new NotFoundException('ไม่พบชุดอุปกรณ์นี้');
    }

    if (existingEquipmentSet.status === data.status) {
      throw new BadRequestException('คุณทำการอัพเดตสถานะเดิม');
    }

    const updated = await this.prisma.equipmentSet.update({
      where: { id },
      data,
    });

    await this.redis.delPattern('equipment-set:*');
    this.equipmentSetGateway.notifyEquipmentSetUpdated(updated.id);

    return updated;
  }

  async addEquipmentInSet(data: AddEquipmentInSetValue) {
    const { equipmentSetId, equipmentSetItem } = data;

    const existingEquipmentSet = await this.prisma.equipmentSet.findUnique({
      where: {
        id: equipmentSetId,
      },
    });

    if (!existingEquipmentSet) {
      throw new NotFoundException('ไม่พบเซ็ตอุปกรณ์นี้');
    }

    if (!equipmentSetItem || equipmentSetItem.length === 0) {
      throw new BadRequestException(
        'กรุณาเลือกอุปกรณ์ในชุดอุปกรณ์อย่างน้อย 1 รายการ',
      );
    }

    const existingIds = equipmentSetItem.map((item) => item.equipmentId);

    const existingEquipments = await this.prisma.equipment.findMany({
      where: { id: { in: existingIds } },
      select: { id: true },
    });

    if (existingIds.length !== existingEquipments.length) {
      throw new BadRequestException('มีอุปกรณ์บางรายการที่ไม่มีอยู่ในระบบ');
    }

    const result = await this.prisma.$transaction(async (tx) => {
      await tx.equipmentSetItem.deleteMany({
        where: {
          setId: existingEquipmentSet.id,
          equipmentId: { notIn: existingIds },
        },
      });

      const updates = equipmentSetItem.map((item) =>
        tx.equipmentSetItem.upsert({
          where: {
            setId_equipmentId: {
              setId: existingEquipmentSet.id,
              equipmentId: item.equipmentId,
            },
          },
          update: {
            quantity: item.quantity,
          },
          create: {
            setId: existingEquipmentSet.id,
            equipmentId: item.equipmentId,
            quantity: item.quantity,
          },
        }),
      );

      return Promise.all(updates);
    });

    await this.redis.delPattern('equipment-set:*');
    this.equipmentSetGateway.notifyEquipmentSetUpdated(existingEquipmentSet.id);

    return result;
  }

  async deleteEquipmentSet(id: string) {
    const existingEquipmentSet = await this.prisma.equipmentSet.findUnique({
      where: { id },
    });

    if (!existingEquipmentSet) {
      throw new NotFoundException('ไม่พบเซ็ตอุปกรณ์นี้');
    }

    const deleted = await this.prisma.equipmentSet.delete({
      where: { id },
    });

    if (existingEquipmentSet.mainImage?.trim()) {
      try {
        await this.r2.deleteObject(existingEquipmentSet.mainImage);
      } catch (err) {
        console.error('Failed to delete equipment set image from R2:', err);
      }
    }

    await this.redis.delPattern('equipment-set:*');
    this.equipmentSetGateway.notifyEquipmentSetUpdated(id);

    return deleted;
  }
}
