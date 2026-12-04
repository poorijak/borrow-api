import { Test, TestingModule } from '@nestjs/testing';
import { UserService } from './user.service';
import { PrismaService } from 'prisma/prisma.service';
import { RedisService } from '@/redis/redis.service';

describe('UserService', () => {
  let service: UserService;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        UserService,
        { provide: PrismaService, useValue: {} },
        { provide: RedisService, useValue: {} },
      ],
    }).compile();

    service = module.get<UserService>(UserService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  it('reuses and invalidates the instructor list', async () => {
    const prisma = {
      user: {
        findMany: jest.fn().mockResolvedValue([]),
        update: jest.fn().mockResolvedValue({ id: 'u1' }),
      },
    };
    const redis = {
      get: jest.fn().mockResolvedValueOnce(null).mockResolvedValueOnce([]),
      set: jest.fn(),
      delPattern: jest.fn(),
    };
    const cachedService = new UserService(prisma as any, redis as any);

    await cachedService.findInstrutorMany();
    await cachedService.findInstrutorMany();
    expect(prisma.user.findMany).toHaveBeenCalledTimes(1);
    await cachedService.update('u1', { name: 'Updated' });
    expect(redis.delPattern).toHaveBeenCalledWith('user:list:*');
  });
});
