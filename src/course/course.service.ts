import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from 'prisma/prisma.service';
import { type GetCourseQueryDTO } from './dto/get-course-query.dto';
import { formatDateToDDMMYY } from 'src/common/libs/formater/format.date';
import { RedisService } from '@/redis/redis.service';

@Injectable()
export class CourseService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly redis: RedisService,
  ) {}
  async create(data: Prisma.CourseCreateInput) {
    const course = await this.prisma.course.create({ data });
    await this.redis.delPattern('course:*');
    return course;
  }

  async udpate(id: string, data: Prisma.CourseUpdateInput) {
    const existingCourse = await this.findById(id);

    if (!existingCourse) {
      throw new NotFoundException('ไม่พบรายวิชานี้');
    }

    if (typeof data.code === 'string') {
      const duplicatedCourse = await this.prisma.course.findFirst({
        where: {
          code: data.code,
          NOT: { id },
        },
      });

      if (duplicatedCourse) {
        throw new BadRequestException('รายวิชามีอยู่แล้ว โปรดเลือกรายวิชาใหม่');
      }
    }

    const course = await this.prisma.course.update({
      where: { id: existingCourse.id },
      data: { label: data.label, code: data.code },
    });
    await this.redis.delPattern('course:*');
    return course;
  }

  async findAll(params: {
    skip?: number;
    limit?: number;
    where?: Prisma.CourseWhereInput;
  }) {
    const { skip, limit, where } = params;

    const courses = await this.prisma.course.findMany({
      skip,
      take: limit,
      where,
      select: {
        id: true,
        label: true,
        code: true,
        updatedAt: true,
        status: true,
      },
      orderBy: {
        code: 'asc',
      },
    });

    return courses.map((c) => {
      return {
        ...c,
        updatedAt: formatDateToDDMMYY(c.updatedAt),
      };
    });
  }

  async findList() {
    const cacheKey = 'course:list';
    const cached = await this.redis.get(cacheKey);
    if (cached) return cached;
    const courses = await this.prisma.course.findMany({
      where: {
        status: 'active',
      },
      orderBy: {
        code: 'asc',
      },
    });

    const result = courses.map((course) => ({
      ...course,
      displayName: `${course.code} || ${course.label}`,
    }));
    await this.redis.set(cacheKey, result);
    return result;
  }

  async findById(id: string) {
    return await this.prisma.course.findUnique({ where: { id } });
  }

  async courseCount() {
    return await this.prisma.course.count();
  }

  async getPaginatedCourse(query: GetCourseQueryDTO) {
    const cacheKey = `course:page:${JSON.stringify(query)}`;
    const cached = await this.redis.get(cacheKey);
    if (cached) return cached;
    const { search, status, page, limit } = query;

    const where: Prisma.CourseWhereInput = {};

    if (status) {
      where.status = status;
    }

    if (search && search.length > 0) {
      where.OR = [
        { label: { contains: search, mode: 'insensitive' } },
        { code: { contains: search, mode: 'insensitive' } },
      ];
    }

    const skip = (page - 1) * limit;

    const [courses, totalCount] = await Promise.all([
      this.findAll({ skip, limit, where }),
      this.courseCount(),
    ]);

    const result = {
      data: courses,
      meta: {
        totalCount,
        page,
        totalPage: Math.ceil(totalCount / limit),
      },
    };
    await this.redis.set(cacheKey, result);
    return result;
  }

  async updateStatus(id: string, data: Prisma.CourseUpdateInput) {
    const course = await this.prisma.course.findUnique({ where: { id } });

    if (!course) {
      throw new NotFoundException('ไม่พบรายวิชานี้');
    }

    if (typeof data.status === 'string' && course.status === data.status) {
      throw new BadRequestException('กรุณาเลือกสถานะอื่น');
    }
    const updated = await this.prisma.course.update({ where: { id }, data });
    await this.redis.delPattern('course:*');
    return updated;
  }

  async deleteCourse(id: string) {
    const deleted = await this.prisma.course.delete({ where: { id } });
    await this.redis.delPattern('course:*');
    return deleted;
  }
}
