import {
  BadRequestException,
  ConflictException,
  Injectable,
  Logger,
  NotFoundException,
  PayloadTooLargeException,
  StreamableFile,
} from '@nestjs/common';
import { createHash, randomUUID } from 'crypto';
import { PrismaService } from 'prisma/prisma.service';
import {
  documents,
  EmbeddingModel,
  Equipment,
  Laboratory,
  Prisma,
} from '@prisma/client';
import { R2Service } from '@/common/cloudflare/r2.service';
import { DocumentProducer } from '@/queue/producers/document.producer';
import { FindDocumentsDto } from './dto/find-documents.dto';
import { UpdateDocumentDto } from './dto/update-document.dto';
import { DocumentsGateway } from './documents.gateway';
import { RedisService } from '@/redis/redis.service';

export interface PdfUploadFile {
  originalname: string;
  buffer: Buffer;
}

const MAX_PDF_BYTES = 50 * 1024 * 1024;

@Injectable()
export class DocumentsService {
  private readonly logger = new Logger(DocumentsService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly r2: R2Service,
    private readonly documentProducer: DocumentProducer,
    private readonly documentsGateway: DocumentsGateway,
    private readonly redis: RedisService,
  ) {}

  async getProgress(documentId: string) {
    const document = await this.prisma.documents.findUnique({
      where: { id: documentId },
      select: { status: true },
    });
    if (!document) throw new NotFoundException('ไม่พบเอกสารนี้');

    if (document.status === 'READY' || document.status === 'FAILED') {
      return {
        documentId,
        state: document.status === 'READY' ? 'completed' : 'failed',
        progress: document.status === 'READY' ? 100 : 0,
      };
    }
    return this.documentProducer.getProgress(documentId);
  }

  async findDocuments({
    page = 1,
    limit = 10,
    equipmentId,
    documentType,
  }: FindDocumentsDto) {
    const cacheKey = `documents:list:${JSON.stringify({ page, limit, equipmentId, documentType })}`;
    const cached = await this.redis.get(cacheKey);
    if (cached) return cached;
    const where: Prisma.documentsWhereInput = { equipmentId, documentType };
    const [documents, totalCount] = await this.prisma.$transaction([
      this.prisma.documents.findMany({
        where,
        skip: (page - 1) * limit,
        take: limit,
        orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
        select: {
          id: true,
          title: true,
          originalFilename: true,
          sizeBytes: true,
          pageCount: true,
          embeddingModel: true,
          documentType: true,
          equipmentId: true,
          labId: true,
          status: true,
          createdAt: true,
          updatedAt: true,
          equipment: { select: { id: true, title: true } },
          laboratory: { select: { id: true, name: true } },
        },
      }),
      this.prisma.documents.count({ where }),
    ]);

    const result = {
      data: documents.map((document) => ({
        ...document,
        sizeBytes: document.sizeBytes.toString(),
      })),
      meta: {
        totalCount,
        page,
        limit,
        totalPage: Math.ceil(totalCount / limit),
      },
    };
    await this.redis.set(cacheKey, result, 30);
    return result;
  }

  async findDocument(id: string) {
    const cacheKey = `documents:detail:${id}`;
    const cached = await this.redis.get(cacheKey);
    if (cached) return cached;
    const document = await this.prisma.documents.findUnique({
      where: { id },
      include: {
        equipment: { select: { id: true, title: true } },
        laboratory: { select: { id: true, name: true } },
      },
    });
    if (!document) throw new NotFoundException('ไม่พบเอกสารนี้');
    const result = { ...document, sizeBytes: document.sizeBytes.toString() };
    await this.redis.set(cacheKey, result, 30);
    return result;
  }

  async downloadPdf(id: string) {
    const document = await this.prisma.documents.findUnique({
      where: { id },
      select: { storageKey: true, originalFilename: true },
    });
    if (!document) throw new NotFoundException('ไม่พบเอกสารนี้');

    const { stream, length } = await this.r2.getObjectStream(
      document.storageKey,
    );
    return new StreamableFile(stream, {
      type: 'application/pdf',
      disposition: `inline; filename="document.pdf"; filename*=UTF-8''${encodeURIComponent(document.originalFilename).replace(/['()*]/g, (char) => `%${char.charCodeAt(0).toString(16).toUpperCase()}`)}`,
      length,
    });
  }

  async retryJob(documentId: string) {
    const document = await this.prisma.documents.findUnique({
      where: { id: documentId },
    });
    if (!document) throw new NotFoundException('ไม่พบเอกสารนี้');

    const result = await this.documentProducer.retryJob(document.id);
    this.documentsGateway.notifyDocumentUpdated(document.id);
    return result;
  }

  async deleteDocument(id: string) {
    const document = await this.prisma.documents.findUnique({
      where: { id },
      select: { storageKey: true, status: true },
    });
    if (!document) throw new NotFoundException('ไม่พบเอกสารนี้');
    if (document.status === 'PROCESSING') {
      throw new ConflictException('เอกสารกำลังประมวลผล กรุณารอให้เสร็จก่อนลบ');
    }
    await this.documentProducer.removeDocumentJob(id);
    await this.r2.deleteObject(document.storageKey);
    await this.prisma.documents.delete({ where: { id } });
    await this.redis.delPattern('documents:*');
    this.documentsGateway.notifyDocumentUpdated(id);
    return { success: true };
  }

  async updateDocument(id: string, body: UpdateDocumentDto) {
    const document = await this.prisma.documents.findUnique({
      where: { id },
      select: { id: true },
    });
    if (!document) throw new NotFoundException('ไม่พบเอกสารนี้');
    if (body.equipmentId && body.laboratoryId) {
      throw new BadRequestException('เลือกผูกอุปกรณ์หรือห้องได้อย่างเดียว');
    }
    if (body.equipmentId) {
      const equipment = await this.prisma.equipment.findUnique({
        where: { id: body.equipmentId },
        select: { id: true },
      });
      if (!equipment) throw new NotFoundException('ไม่พบอุปกรณ์นี้');
    }
    if (body.laboratoryId) {
      const lab = await this.prisma.laboratory.findUnique({
        where: { id: body.laboratoryId },
        select: { id: true },
      });
      if (!lab) throw new NotFoundException('ไม่พบห้องนี้');
    }
    await this.prisma.documents.update({
      where: { id },
      data: {
        title: body.title,
        equipmentId: body.laboratoryId ? null : body.equipmentId,
        labId: body.equipmentId ? null : body.laboratoryId,
        ...(body.documentType !== undefined
          ? { documentType: body.documentType }
          : {}),
      },
    });
    await this.redis.delPattern('documents:*');
    this.documentsGateway.notifyDocumentUpdated(id);
    return this.findDocument(id);
  }

  async uploadDocument(
    file: PdfUploadFile,
    title: string,
    equipmentId?: string,
    laboratoryId?: string,
    documentType: 'MANUFACTURER_MANUAL' | 'ADMIN_NOTE' = 'MANUFACTURER_MANUAL',
    embeddingModel: EmbeddingModel = EmbeddingModel.JINA_EMBEDDINGS_V4,
  ) {
    if (
      typeof title !== 'string' ||
      !title.trim() ||
      title.trim().length > 180
    ) {
      throw new BadRequestException('Title must contain 1–180 characters');
    }

    if (!file || !file.buffer?.length) {
      throw new BadRequestException('PDF file is required');
    }

    if (file.buffer.length > MAX_PDF_BYTES) {
      throw new PayloadTooLargeException('PDF must not exceed 50 MiB');
    }

    if (file.buffer.subarray(0, 5).toString('ascii') !== '%PDF-') {
      throw new BadRequestException('File must have a PDF signature');
    }

    if (equipmentId && laboratoryId) {
      throw new BadRequestException('เลือกผูกอุปกรณ์หรือห้องได้อย่างเดียว');
    }

    let equipment: Equipment | null = null;
    let lab: Laboratory | null = null;

    if (equipmentId) {
      equipment = await this.prisma.equipment.findUnique({
        where: {
          id: equipmentId,
        },
      });

      if (!equipment) {
        throw new NotFoundException('ไม่พบอุปกรณ์นีh');
      }
    }

    if (laboratoryId) {
      lab = await this.prisma.laboratory.findUnique({
        where: {
          id: laboratoryId,
        },
      });

      if (!lab) {
        throw new NotFoundException('ไม่พบห้องนี้');
      }
    }

    const id = randomUUID();
    const originalFilename = file.originalname;

    const folder = equipment
      ? `${equipment.title}`
      : lab
        ? `${lab.name}`
        : `${title}`;
    const existing = await this.r2.getFolderPrefix(`document/${folder}/`);
    let key = existing.Contents?.[0]?.Key;
    const reusedObject = Boolean(key);
    let storedBuffer = file.buffer;

    if (key) {
      const { stream } = await this.r2.getObjectStream(key);
      const chunks: Buffer[] = [];
      for await (const chunk of stream) chunks.push(Buffer.from(chunk));
      storedBuffer = Buffer.concat(chunks);
    }

    if (!key) {
      const uploaded = await this.r2.uploadDocument({
        key: `document/${folder}/${id}`,
        body: file.buffer,
        contentType: 'application/pdf',
        contentLength: file.buffer.length,
      });
      key = uploaded.key;
    }

    let document: documents;
    try {
      document = await this.prisma.documents.create({
        data: {
          id,
          title,
          originalFilename,
          storageKey: key,
          mimeType: 'application/pdf',
          sizeBytes: BigInt(storedBuffer.length),
          fileHash: createHash('sha256').update(storedBuffer).digest('hex'),
          status: 'UPLOADED',
          embeddingModel,
          equipmentId: equipment?.id,
          labId: lab?.id,
          documentType,
        },
      });
    } catch (error) {
      if (!reusedObject) {
        try {
          await this.r2.deleteObject(key);
        } catch (cleanupError) {
          this.logger.error(`R2 cleanup failed for ${key}`, cleanupError);
        }
      }
      throw error;
    }

    await this.redis.delPattern('documents:list:*');
    await this.documentProducer.addSendProcessingDocument(document.id);
    this.documentsGateway.notifyDocumentUpdated(document.id);
    return { ...document, sizeBytes: document.sizeBytes.toString() };
  }
}
