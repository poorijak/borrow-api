import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { DocumentsService } from './documents.service';
import { FindDocumentsDto } from './dto/find-documents.dto';
import type { PrismaService } from '../../prisma/prisma.service';
import type { R2Service } from '../common/cloudflare/r2.service';
import type { DocumentProducer } from '../queue/producers/document.producer';
import {
  BadRequestException,
  ConflictException,
  NotFoundException,
} from '@nestjs/common';
import { UpdateDocumentDto } from './dto/update-document.dto';
import { Readable } from 'node:stream';
import type { DocumentsGateway } from './documents.gateway';
import type { RedisService } from '../redis/redis.service';

jest.mock('prisma/prisma.service', () => ({ PrismaService: class {} }), {
  virtual: true,
});
jest.mock('@/common/cloudflare/r2.service', () => ({ R2Service: class {} }), {
  virtual: true,
});
jest.mock(
  '@/queue/producers/document.producer',
  () => ({ DocumentProducer: class {} }),
  { virtual: true },
);

describe('Document list', () => {
  it('streams the stored PDF with an encoded original filename', async () => {
    const stream = Readable.from([Buffer.from('%PDF-1.7')]);
    const prisma = {
      documents: {
        findUnique: jest.fn().mockResolvedValue({
          storageKey: 'documents/manual.pdf',
          originalFilename: 'คู่มือ.pdf',
        }),
      },
    };
    const r2 = {
      getObjectStream: jest.fn().mockResolvedValue({ stream, length: 8 }),
    };
    const service = new DocumentsService(
      prisma as unknown as PrismaService,
      r2 as unknown as R2Service,
      {} as DocumentProducer,
      { notifyDocumentUpdated: jest.fn() } as unknown as DocumentsGateway,
      {
        get: jest.fn().mockResolvedValue(null),
        set: jest.fn(),
        delPattern: jest.fn(),
      } as unknown as RedisService,
    );

    const file = await service.downloadPdf('doc');

    expect(r2.getObjectStream).toHaveBeenCalledWith('documents/manual.pdf');
    expect(file.getStream()).toBe(stream);
    expect(file.getHeaders()).toEqual({
      type: 'application/pdf',
      disposition: `inline; filename="document.pdf"; filename*=UTF-8''${encodeURIComponent('คู่มือ.pdf')}`,
      length: 8,
    });
  });

  it('does not request R2 when the document does not exist', async () => {
    const prisma = {
      documents: { findUnique: jest.fn().mockResolvedValue(null) },
    };
    const r2 = { getObjectStream: jest.fn() };
    const service = new DocumentsService(
      prisma as unknown as PrismaService,
      r2 as unknown as R2Service,
      {} as DocumentProducer,
      { notifyDocumentUpdated: jest.fn() } as unknown as DocumentsGateway,
      {
        get: jest.fn().mockResolvedValue(null),
        set: jest.fn(),
        delPattern: jest.fn(),
      } as unknown as RedisService,
    );

    await expect(service.downloadPdf('missing')).rejects.toThrow(
      NotFoundException,
    );
    expect(r2.getObjectStream).not.toHaveBeenCalled();
  });

  const updateFixture = () => {
    const prisma = {
      documents: {
        findUnique: jest.fn().mockResolvedValue({ id: 'doc', sizeBytes: 1n }),
        update: jest.fn().mockResolvedValue({ id: 'doc' }),
      },
      equipment: {
        findUnique: jest.fn().mockResolvedValue({ id: 'equipment' }),
      },
      laboratory: { findUnique: jest.fn().mockResolvedValue({ id: 'lab' }) },
    };
    return {
      prisma,
      service: new DocumentsService(
        prisma as unknown as PrismaService,
        {} as R2Service,
        {} as DocumentProducer,
        { notifyDocumentUpdated: jest.fn() } as unknown as DocumentsGateway,
        {
          get: jest.fn().mockResolvedValue(null),
          set: jest.fn(),
          delPattern: jest.fn(),
        } as unknown as RedisService,
      ),
    };
  };

  it.each([
    {
      body: { equipmentId: 'equipment' },
      expected: { equipmentId: 'equipment', labId: null },
    },
    {
      body: { laboratoryId: 'lab' },
      expected: { equipmentId: null, labId: 'lab' },
    },
    {
      body: { equipmentId: null },
      expected: { equipmentId: null, labId: undefined },
    },
    {
      body: { laboratoryId: null },
      expected: { equipmentId: undefined, labId: null },
    },
    {
      body: { equipmentId: null, laboratoryId: null },
      expected: { equipmentId: null, labId: null },
    },
    {
      body: { title: 'new title' },
      expected: { equipmentId: undefined, labId: undefined },
    },
  ])('updates document bindings with $body', async ({ body, expected }) => {
    const { prisma, service } = updateFixture();
    await service.updateDocument('doc', body);
    expect(prisma.documents.update).toHaveBeenCalledWith({
      where: { id: 'doc' },
      data: expect.objectContaining(expected),
    });
  });

  it('rejects binding both an equipment and a laboratory', async () => {
    const { prisma, service } = updateFixture();
    await expect(
      service.updateDocument('doc', {
        equipmentId: 'equipment',
        laboratoryId: 'lab',
      }),
    ).rejects.toThrow(BadRequestException);
    expect(prisma.documents.update).not.toHaveBeenCalled();
  });

  it.each(['equipment', 'laboratory'] as const)(
    'rejects an unknown %s without updating',
    async (relation) => {
      const { prisma, service } = updateFixture();
      prisma[relation].findUnique.mockResolvedValue(null);
      const body =
        relation === 'equipment'
          ? { equipmentId: 'missing' }
          : { laboratoryId: 'missing' };
      await expect(service.updateDocument('doc', body)).rejects.toThrow(
        NotFoundException,
      );
      expect(prisma.documents.update).not.toHaveBeenCalled();
    },
  );

  it('allows clearing bindings with null and validates UUIDs', async () => {
    expect(
      await validate(
        plainToInstance(UpdateDocumentDto, {
          equipmentId: null,
          laboratoryId: null,
        }),
      ),
    ).toHaveLength(0);
    expect(
      await validate(
        plainToInstance(UpdateDocumentDto, { equipmentId: 'invalid' }),
      ),
    ).not.toHaveLength(0);
    expect(
      await validate(
        plainToInstance(UpdateDocumentDto, { laboratoryId: 'invalid' }),
      ),
    ).not.toHaveLength(0);
  });

  const deleteFixture = (status: string | null = 'READY') => {
    const prisma = {
      documents: {
        findUnique: jest
          .fn()
          .mockResolvedValue(
            status ? { status, storageKey: 'document/file' } : null,
          ),
        delete: jest.fn().mockResolvedValue({ id: 'doc' }),
      },
    };
    const r2 = { deleteObject: jest.fn().mockResolvedValue({ success: true }) };
    const producer = {
      removeDocumentJob: jest.fn().mockResolvedValue(undefined),
    };
    const service = new DocumentsService(
      prisma as unknown as PrismaService,
      r2 as unknown as R2Service,
      producer as unknown as DocumentProducer,
      { notifyDocumentUpdated: jest.fn() } as unknown as DocumentsGateway,
      {
        get: jest.fn().mockResolvedValue(null),
        set: jest.fn(),
        delPattern: jest.fn(),
      } as unknown as RedisService,
    );
    return { prisma, r2, producer, service };
  };

  it('removes a queued job and its PDF before deleting the document', async () => {
    const { service, producer, r2, prisma } = deleteFixture('QUEUED');
    await expect(service.deleteDocument('doc')).resolves.toEqual({
      success: true,
    });
    expect(producer.removeDocumentJob).toHaveBeenCalledWith('doc');
    expect(r2.deleteObject).toHaveBeenCalledWith('document/file');
    expect(prisma.documents.delete).toHaveBeenCalledWith({
      where: { id: 'doc' },
    });
    expect(producer.removeDocumentJob.mock.invocationCallOrder[0]).toBeLessThan(
      r2.deleteObject.mock.invocationCallOrder[0],
    );
    expect(r2.deleteObject.mock.invocationCallOrder[0]).toBeLessThan(
      prisma.documents.delete.mock.invocationCallOrder[0],
    );
  });

  it('does not delete a document or PDF while processing', async () => {
    const { service, producer, r2, prisma } = deleteFixture('PROCESSING');
    await expect(service.deleteDocument('doc')).rejects.toThrow(
      ConflictException,
    );
    expect(producer.removeDocumentJob).not.toHaveBeenCalled();
    expect(r2.deleteObject).not.toHaveBeenCalled();
    expect(prisma.documents.delete).not.toHaveBeenCalled();
  });

  it('does not delete a PDF if its job becomes active before removal', async () => {
    const { service, producer, r2, prisma } = deleteFixture('QUEUED');
    producer.removeDocumentJob.mockRejectedValue(new ConflictException());
    await expect(service.deleteDocument('doc')).rejects.toThrow(
      ConflictException,
    );
    expect(r2.deleteObject).not.toHaveBeenCalled();
    expect(prisma.documents.delete).not.toHaveBeenCalled();
  });

  it('keeps the document when R2 deletion fails', async () => {
    const { service, r2, prisma } = deleteFixture();
    r2.deleteObject.mockRejectedValue(new Error('R2 unavailable'));
    await expect(service.deleteDocument('doc')).rejects.toThrow(
      'R2 unavailable',
    );
    expect(prisma.documents.delete).not.toHaveBeenCalled();
  });

  it('returns 404 when deleting an unknown document', async () => {
    const { service, r2 } = deleteFixture(null);
    await expect(service.deleteDocument('missing')).rejects.toThrow(
      NotFoundException,
    );
    expect(r2.deleteObject).not.toHaveBeenCalled();
  });

  it('validates partial edits without defaulting or accepting null documentType', async () => {
    const dto = plainToInstance(UpdateDocumentDto, { title: ' note ' });
    expect(dto.title).toBe('note');
    expect(dto.documentType).toBeUndefined();
    expect(await validate(dto)).toHaveLength(0);
    expect(
      await validate(
        plainToInstance(UpdateDocumentDto, { documentType: null }),
      ),
    ).not.toHaveLength(0);
  });

  it.each([
    ['READY', 'completed', 100],
    ['FAILED', 'failed', 0],
  ])(
    'returns persisted %s progress even after Redis removes the job',
    async (status, state, progress) => {
      const prisma = {
        documents: { findUnique: jest.fn().mockResolvedValue({ status }) },
      };
      const producer = {
        getProgress: jest.fn().mockRejectedValue(new NotFoundException()),
      };
      const service = new DocumentsService(
        prisma as unknown as PrismaService,
        {} as R2Service,
        producer as unknown as DocumentProducer,
        { notifyDocumentUpdated: jest.fn() } as unknown as DocumentsGateway,
        {
          get: jest.fn().mockResolvedValue(null),
          set: jest.fn(),
          delPattern: jest.fn(),
        } as unknown as RedisService,
      );
      await expect(service.getProgress('doc')).resolves.toEqual({
        documentId: 'doc',
        state,
        progress,
      });
      expect(producer.getProgress).not.toHaveBeenCalled();
    },
  );

  it('reads live progress from Redis for a processing document', async () => {
    const prisma = {
      documents: {
        findUnique: jest.fn().mockResolvedValue({ status: 'PROCESSING' }),
      },
    };
    const result = { documentId: 'doc', state: 'active', progress: 60 };
    const producer = { getProgress: jest.fn().mockResolvedValue(result) };
    const service = new DocumentsService(
      prisma as unknown as PrismaService,
      {} as R2Service,
      producer as unknown as DocumentProducer,
      { notifyDocumentUpdated: jest.fn() } as unknown as DocumentsGateway,
      {
        get: jest.fn().mockResolvedValue(null),
        set: jest.fn(),
        delPattern: jest.fn(),
      } as unknown as RedisService,
    );
    await expect(service.getProgress('doc')).resolves.toEqual(result);
    expect(producer.getProgress).toHaveBeenCalledWith('doc');
  });

  it('returns 404 for progress of a missing document', async () => {
    const prisma = {
      documents: { findUnique: jest.fn().mockResolvedValue(null) },
    };
    const producer = { getProgress: jest.fn() };
    const service = new DocumentsService(
      prisma as unknown as PrismaService,
      {} as R2Service,
      producer as unknown as DocumentProducer,
      { notifyDocumentUpdated: jest.fn() } as unknown as DocumentsGateway,
      {
        get: jest.fn().mockResolvedValue(null),
        set: jest.fn(),
        delPattern: jest.fn(),
      } as unknown as RedisService,
    );
    await expect(service.getProgress('missing')).rejects.toThrow(
      NotFoundException,
    );
    expect(producer.getProgress).not.toHaveBeenCalled();
  });

  it('loads detail by id and serializes the file size', async () => {
    const prisma = {
      documents: {
        findUnique: jest
          .fn()
          .mockResolvedValue({ id: 'doc', sizeBytes: 9007199254740993n }),
      },
    };
    const service = new DocumentsService(
      prisma as unknown as PrismaService,
      {} as R2Service,
      {} as DocumentProducer,
      { notifyDocumentUpdated: jest.fn() } as unknown as DocumentsGateway,
      {
        get: jest.fn().mockResolvedValue(null),
        set: jest.fn(),
        delPattern: jest.fn(),
      } as unknown as RedisService,
    );
    const result = await service.findDocument('doc');
    expect(prisma.documents.findUnique).toHaveBeenCalledWith(
      expect.objectContaining({ where: { id: 'doc' } }),
    );
    expect(result.sizeBytes).toBe('9007199254740993');
    expect(() => JSON.stringify(result)).not.toThrow();
  });

  it('returns not found for an unknown document', async () => {
    const prisma = {
      documents: { findUnique: jest.fn().mockResolvedValue(null) },
    };
    const service = new DocumentsService(
      prisma as unknown as PrismaService,
      {} as R2Service,
      {} as DocumentProducer,
      { notifyDocumentUpdated: jest.fn() } as unknown as DocumentsGateway,
      {
        get: jest.fn().mockResolvedValue(null),
        set: jest.fn(),
        delPattern: jest.fn(),
      } as unknown as RedisService,
    );
    await expect(service.findDocument('missing')).rejects.toThrow(
      NotFoundException,
    );
  });
  it('uses both filters for rows and count, paginates, and serializes BigInt without losing precision', async () => {
    const row = { id: 'doc', sizeBytes: 9007199254740993n };
    const prisma = {
      documents: {
        findMany: jest.fn().mockResolvedValue([row]),
        count: jest.fn().mockResolvedValue(21),
      },
      $transaction: jest.fn((operations: Promise<unknown>[]) =>
        Promise.all(operations),
      ),
    };
    const service = new DocumentsService(
      prisma as unknown as PrismaService,
      {} as R2Service,
      {} as DocumentProducer,
      { notifyDocumentUpdated: jest.fn() } as unknown as DocumentsGateway,
      {
        get: jest.fn().mockResolvedValue(null),
        set: jest.fn(),
        delPattern: jest.fn(),
      } as unknown as RedisService,
    );
    const filter = {
      page: 2,
      limit: 10,
      equipmentId: '6c2c88ac-506a-46f2-9af7-0416c22a8a19',
      documentType: 'ADMIN_NOTE' as const,
    };
    const result = await service.findDocuments(filter);
    const where = {
      equipmentId: filter.equipmentId,
      documentType: filter.documentType,
    };
    expect(prisma.documents.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where,
        skip: 10,
        take: 10,
        orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      }),
    );
    expect(prisma.documents.count).toHaveBeenCalledWith({ where });
    expect(result.meta).toEqual({
      totalCount: 21,
      page: 2,
      limit: 10,
      totalPage: 3,
    });
    expect(result.data[0].sizeBytes).toBe('9007199254740993');
    expect(() => JSON.stringify(result)).not.toThrow();
  });

  it('uses defaults and returns empty pagination metadata', async () => {
    const prisma = {
      documents: {
        findMany: jest.fn().mockResolvedValue([]),
        count: jest.fn().mockResolvedValue(0),
      },
      $transaction: jest.fn((operations: Promise<unknown>[]) =>
        Promise.all(operations),
      ),
    };
    const service = new DocumentsService(
      prisma as unknown as PrismaService,
      {} as R2Service,
      {} as DocumentProducer,
      { notifyDocumentUpdated: jest.fn() } as unknown as DocumentsGateway,
      {
        get: jest.fn().mockResolvedValue(null),
        set: jest.fn(),
        delPattern: jest.fn(),
      } as unknown as RedisService,
    );
    const query = plainToInstance(FindDocumentsDto, {});
    expect(await validate(query)).toHaveLength(0);
    await expect(service.findDocuments(query)).resolves.toEqual({
      data: [],
      meta: { totalCount: 0, page: 1, limit: 10, totalPage: 0 },
    });
  });

  it('transforms valid query strings into pagination numbers', async () => {
    const query = plainToInstance(FindDocumentsDto, {
      page: '2',
      limit: '20',
      documentType: 'MANUFACTURER_MANUAL',
    });
    expect(await validate(query)).toHaveLength(0);
    expect(query.page).toBe(2);
    expect(query.limit).toBe(20);
  });

  it.each([
    { page: '0' },
    { page: '1.5' },
    { limit: '101' },
    { limit: 'bad' },
    { equipmentId: 'invalid' },
    { documentType: 'invalid' },
  ])('rejects invalid filters %j', async (input) => {
    expect(
      (await validate(plainToInstance(FindDocumentsDto, input))).length,
    ).toBeGreaterThan(0);
  });
});
