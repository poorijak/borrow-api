import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { EquipmentCategory, Prisma } from '@prisma/client';
import { type ActiveStatus } from '@/types';
import { PrismaService } from 'prisma/prisma.service';
import { R2Service } from 'src/common/cloudflare/r2.service';
import { formatDateToDDMMYY } from 'src/common/libs/formater/format.date';
import { RedisService } from '@/redis/redis.service';
import { CategoryGateway } from './category.gateway';

@Injectable()
export class CategoryService {
  constructor(
    private readonly prisma: PrismaService,
    private r2: R2Service,
    private redis: RedisService,
    private categoryGateway: CategoryGateway,
  ) {}
  async createMain(data: Prisma.EquipmentCategoryCreateInput) {
    const cate = await this.prisma.equipmentCategory.create({
      data,
    });

    await this.redis.delPattern('category:*');

    this.categoryGateway.notifyCategoryUpdated(cate.id);

    return cate;
  }

  async upsertSubCate(
    data: { title: string },
    mainCateId: string,
    id?: string,
  ) {
    const existingCate = await this.prisma.equipmentCategory.findUnique({
      where: { id: mainCateId },
    });

    const code = this.generateCategoryCode();

    if (!existingCate) {
      throw new NotFoundException('ไม่พบหมวดหมู่นี้');
    }

    const subCate = await this.prisma.equipmentSubCategory.upsert({
      where: {
        id: id || '',
      },
      update: {
        title: data.title,
      },
      create: {
        title: data.title,
        code,
        mainCategory: {
          connect: {
            id: existingCate.id,
          },
        },
        status: 'active',
      },
    });

    await this.redis.delPattern('category:*');
    await this.redis.delPattern('equipment:*');

    this.categoryGateway.notifySubCategoryUpdate(subCate.id);

    return subCate;
  }

  async updateMain(id: string, data: Prisma.EquipmentCategoryUpdateInput) {
    const cate = await this.getCategoryById(id);

    if (!cate) {
      throw new BadRequestException('ไม่พบหมวดหมู่นี้');
    }

    const updated = await this.prisma.equipmentCategory.update({
      where: { id: cate.id },
      data,
    });

    await this.redis.delPattern('category:*');
    await this.redis.delPattern('equipment:*');

    this.categoryGateway.notifyCategoryUpdated(updated.id);

    return updated;
  }

  async getCategories(params: {
    where?: Prisma.EquipmentCategoryWhereInput;
    skip?: number;
    limit?: number;
  }) {
    try {
      const { where, skip = 0, limit = 1 } = params;
      const cate = await this.prisma.equipmentCategory.findMany({
        skip,
        take: limit,
        where,
        include: {
          equipmentSubCategories: {
            include: {
              _count: {
                select: { equipment: true },
              },
            },
          },
        },
      });

      const mainCate = cate.map(
        ({
          id,
          title,
          status,
          updatedAt,
          mainImage,
          equipmentSubCategories,
        }) => {
          const totalEquipment = equipmentSubCategories.reduce(
            (acc, sub) => acc + sub._count.equipment,
            0,
          );

          return {
            id,
            title,
            status,
            updatedAt: formatDateToDDMMYY(updatedAt),
            mainImage,
            equipmentCount: totalEquipment,
          };
        },
      );

      return mainCate;
    } catch (error) {
      console.error(error);

      throw error;
    }
  }

  async getSubCategories(
    mainCategoryId: string,
    params: {
      skip?: number;
      limit?: number;
    },
  ) {
    const { skip = 0, limit = 1 } = params;
    const existingCate = await this.getCategoryById(mainCategoryId);

    if (!existingCate) {
      throw new NotFoundException('ไม่พบหมวดหมู่นี้');
    }

    const subCate = await this.prisma.equipmentSubCategory.findMany({
      where: {
        mainCategoryId,
      },
      skip,
      take: limit,
      include: {
        _count: {
          select: {
            equipment: true,
          },
        },
      },
    });

    return subCate.map(({ id, title, updatedAt, _count }) => ({
      id,
      title,
      updatedAt: formatDateToDDMMYY(updatedAt),
      equipmentCount: _count.equipment,
    }));
  }

  async getSubCategoriesAll() {
    const cacheKey = `category:sub:all`;

    const cacheData = await this.redis.get(cacheKey);

    if (cacheData) {
      return cacheData;
    }

    const result = await this.prisma.equipmentSubCategory.findMany();

    await this.redis.set(cacheKey, result, 300);

    return result;
  }

  async getCategoryById(id: string) {
    const cacheKey = `category:main:${id}`;

    const cacheData = await this.redis.get<EquipmentCategory>(cacheKey);

    if (cacheData) {
      return cacheData;
    }

    const cate = await this.prisma.equipmentCategory.findUnique({
      where: { id },
    });

    if (!cate) {
      throw new NotFoundException('Category not found');
    }

    await this.redis.set(cacheKey, cate, 300);
    return cate;
  }

  async getSubCategoryById(id: string) {
    return this.prisma.equipmentSubCategory.findUnique({ where: { id } });
  }

  async getPaginatedSubCategories(
    mainCategoryId: string,
    params: { page: number; limit: number },
  ) {
    const cacheKey = `category:sub:list:${mainCategoryId}:${JSON.stringify(params)}`;

    const cacheData = await this.redis.get(cacheKey);

    if (cacheData) {
      return cacheData;
    }
    const skip = (params.page - 1) * params.limit;

    const [data, totalCount] = await Promise.all([
      this.getSubCategories(mainCategoryId, { skip, limit: params.limit }),
      this.countSubCategories({ mainCategoryId }),
    ]);

    const result = {
      data,
      meta: {
        totalCount,
        page: params.page,
        totalPages: Math.ceil(totalCount / params.limit),
      },
    };

    await this.redis.set(cacheKey, result, 300);

    return result;
  }
  async getPaginatedCategories(
    status: ActiveStatus,
    params: { page: number; limit: number },
  ) {
    const cacheKey = `category:main:list:${status || 'all'}:${JSON.stringify(params)}`;

    const cacheData = await this.redis.get(cacheKey);
    if (cacheData) {
      console.log('cacheData');
      return cacheData;
    }
    const skip = (params.page - 1) * params.limit;

    const where = status ? { status } : undefined;

    const [data, total] = await Promise.all([
      this.getCategories({ skip, limit: params.limit, where }),
      this.countCategories({ where }),
    ]);

    const result = {
      data: data,
      meta: {
        page: params.page,
        total,
        totalPages: Math.ceil(total / params.limit),
      },
    };

    await this.redis.set(cacheKey, result, 300);

    return result;
  }

  async countCategories(params: {
    where?: Prisma.EquipmentCategoryWhereInput;
  }) {
    const { where } = params;
    return await this.prisma.equipmentCategory.count({ where });
  }

  async countSubCategories(where: Prisma.EquipmentSubCategoryWhereInput) {
    return await this.prisma.equipmentSubCategory.count({ where });
  }

  async deleteCategory(id: string) {
    const cate = await this.getCategoryById(id);

    if (!cate) {
      throw new NotFoundException('Cateogory not found');
    }

    if (cate.mainImage) {
      try {
        await this.r2.deleteObject(cate.mainImage);
      } catch (err) {
        console.warn('R2 delete failed:', err);
      }
    }

    const category = await this.prisma.equipmentCategory.delete({
      where: { id },
    });
    await this.redis.delPattern('category:*');

    this.categoryGateway.notifyCategoryUpdated(category.id);

    return { success: true };
  }

  async deleteSubCategory(id: string) {
    const existingSubCate = await this.getSubCategoryById(id);

    if (!existingSubCate) {
      throw new NotFoundException('ไม่พบหมวดหมู่นี้');
    }

    const subCate = await this.prisma.equipmentSubCategory.delete({
      where: { id },
    });

    await this.redis.delPattern('category:*');
    await this.redis.delPattern('equipment:*');

    this.categoryGateway.notifySubCategoryUpdate(subCate.id);

    return { success: true };
  }

  async updateMainCateStatus(
    id: string,
    data: Prisma.EquipmentCategoryUpdateInput,
  ) {
    const cate = await this.getCategoryById(id);

    if (!cate) {
      throw new NotFoundException('Category not found');
    }

    if (cate.status === data.status) {
      throw new BadRequestException('กรุณาเลือกหมวดหมู่อื่น');
    }
    const updated = await this.prisma.equipmentCategory.update({
      where: { id },
      data,
    });

    await this.redis.delPattern('category:*');

    this.categoryGateway.notifyCategoryUpdated(updated.id);

    return updated;
  }

  generateCategoryCode() {
    return 'CUSTOM_' + Date.now().toString(36).toUpperCase();
  }
}
