import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { Equipment, EquipmentResponse } from '@/types';
import { PrismaService } from 'prisma/prisma.service';
import { R2Service } from 'src/common/cloudflare/r2.service';
import { formatDateToDDMMYY } from 'src/common/libs/formater/format.date';
import { GetEquipmentsQueryDto } from './dto/EquipmentDto';
import { EquipmentValue } from '@/schemas';
import { RedisService } from '@/redis/redis.service';

@Injectable()
export class EquipmentService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly r2: R2Service,
    private readonly redis: RedisService,
  ) {}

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
        const tagData = Array.from({ length: totalStock }).map((_, index) => ({
          equipmentId: newEquipment.id,
          tagCode: `${tagName.replace(/\s+/g, '').toUpperCase()}-${index + 1}`,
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

    return created;
  }

  async updateData(id: string, data: Prisma.EquipmentUpdateInput) {
    const updated = await this.prisma.equipment.update({
      where: { id },
      data,
    });

    await this.redis.delPattern('equipment:*');

    return updated;
  }

  async getEquipmentTag(equipmentId: string) {
    const cacheKey = `equipment:tag:${equipmentId}`;

    const cacheData = await this.redis.get(cacheKey);

    if (cacheData) {
      console.log('cacheData');

      return cacheData;
    }

    console.log(equipmentId);

    const equipmentTag = await this.prisma.equipmentTag.findMany({
      where: {
        equipmentId,
      },
    });

    console.log(equipmentTag);

    await this.redis.set(cacheKey, equipmentTag, 60);

    return equipmentTag;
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
    orderBy?: Prisma.EquipmentOrderByWithRelationInput;
  }): Promise<Equipment[]> {
    const { skip, limit, where, orderBy } = params;

    const equipments = await this.prisma.equipment.findMany({
      skip,
      take: limit,
      where,
      orderBy,
      include: {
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

    return await Promise.all(
      equipments.map(
        async ({
          id,
          mainImage,
          title,
          description,
          status,
          updatedAt,
          category,
        }) => {
          const mainCategoryTitle = category.mainCategory.title;
          const mainCategoryId = category.mainCategory.id;
          const totalStock = await this.getTotalStock(id);
          const borrowedQty = await this.getBorrowedEquipment(id);
          const availableQty = await this.getEquipmentTagAvailable(id);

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
          };
        },
      ),
    );
  }

  async getEquipmentById(id: string) {
    return await this.prisma.equipment.findUnique({ where: { id } });
  }

  async getEquipmentByCategoryId(
    where: Prisma.EquipmentCategoryWhereUniqueInput,
  ) {
    const cacheKey = `equipment:category:${where.id ?? JSON.stringify(where)}`;

    const cacheData = await this.redis.get(cacheKey);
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
              },
            },
          },
        },
      },
    });

    if (!data) return { category: null };

    const subCategory = await Promise.all(
      data.equipmentSubCategories.map(async (s) => {
        const equipments = await Promise.all(
          s.equipment.map(async (eq) => ({
            ...eq,
            totalStock: await this.getTotalStock(eq.id),
            borrowedQty: await this.getBorrowedEquipment(eq.id),
            availableQty: await this.getEquipmentTagAvailable(eq.id),
          })),
        );
        return {
          ...s,
          equipments,
        };
      }),
    );

    const result = {
      category: {
        ...data,
        subCategory,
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
      subCategoryId,
      page,
      limit = 10,
      totalStock = 'desc',
      search,
    } = query;

    const where: Prisma.EquipmentWhereInput = {};
    const orderBy: Prisma.EquipmentOrderByWithRelationInput = {};

    if (status) where.status = status;

    if (search && search.length > 0) {
      where.OR = [{ title: { contains: search, mode: 'insensitive' } }];
    }
    if (categoryId && categoryId.length > 0) {
      where.category = {
        mainCategoryId: { in: categoryId },
      };
    }

    if (subCategoryId && subCategoryId.length > 0) {
      where.subCategoryId = { in: subCategoryId };
    }

    if (totalStock) {
      orderBy.equipmentTags = {
        _count: totalStock,
      };
    }

    const skip = (page - 1) * limit;

    const [equipments, totalCount] = await Promise.all([
      this.getEquipments({ skip, limit, where, orderBy }),
      this.equipmentCount(where),
    ]);

    const result = {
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

    return update;
  }

  async deleteEquipment(id: string) {
    const existingEquipment = await this.getEquipmentById(id);

    if (!existingEquipment) {
      throw new NotFoundException('ไม่พบอุปกรณ์นี้');
    }

    if (existingEquipment.mainImage) {
      await this.r2.deleteImage(existingEquipment.mainImage);
    }

    const updated = await this.prisma.equipment.delete({ where: { id } });

    await this.redis.delPattern('equipment:*');
    await this.redis.delPattern('category:*');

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
