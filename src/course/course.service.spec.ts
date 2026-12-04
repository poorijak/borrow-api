import { Test, TestingModule } from '@nestjs/testing';
import { CourseService } from './course.service';
import { PrismaService } from 'prisma/prisma.service';
import { RedisService } from '@/redis/redis.service';

describe('CourseService', () => {
  let service: CourseService;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        CourseService,
        { provide: PrismaService, useValue: {} },
        { provide: RedisService, useValue: {} },
      ],
    }).compile();

    service = module.get<CourseService>(CourseService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  it('reuses and invalidates the active course list', async () => {
    const prisma = {
      course: {
        findMany: jest.fn().mockResolvedValue([]),
        create: jest.fn().mockResolvedValue({ id: 'c1' }),
      },
    };
    const redis = {
      get: jest.fn().mockResolvedValueOnce(null).mockResolvedValueOnce([]),
      set: jest.fn(),
      delPattern: jest.fn(),
    };
    const cachedService = new CourseService(prisma as any, redis as any);

    await cachedService.findList();
    await cachedService.findList();
    expect(prisma.course.findMany).toHaveBeenCalledTimes(1);
    await cachedService.create({ code: 'C1', label: 'Course' });
    expect(redis.delPattern).toHaveBeenCalledWith('course:*');
  });
});
