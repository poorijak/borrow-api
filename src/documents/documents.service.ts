import {
  BadRequestException,
  Injectable,
  Logger,
  NotFoundException,
  PayloadTooLargeException,
} from '@nestjs/common';
import { createHash, randomUUID } from 'crypto';
import { PrismaService } from 'prisma/prisma.service';
import { documents, Equipment, Laboratory } from '@prisma/client';
import { R2Service } from '@/common/cloudflare/r2.service';
import { DocumentProducer } from '@/queue/producers/document.producer';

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
  ) {}

  async uploadDocument(
    file: PdfUploadFile,
    title: string,
    equipmentId?: string,
    laboratoryId?: string,
    documentType: 'MANUFACTURER_MANUAL' | 'ADMIN_NOTE' = 'MANUFACTURER_MANUAL',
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
        throw new NotFoundException('ไม่พบอุปกรณ์นี้');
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
        : `${id}`;
    const key = `document/${folder}/${id}`;
    const uploaded = await this.r2.uploadDocument({
      key,
      body: file.buffer,
      contentType: 'application/pdf',
      contentLength: file.buffer.length,
    });

    let document: documents | null = null;
    try {
      document = await this.prisma.documents.create({
        data: {
          id,
          title,
          originalFilename,
          storageKey: uploaded.key,
          mimeType: 'application/pdf',
          sizeBytes: BigInt(file.buffer.length),
          fileHash: createHash('sha256').update(file.buffer).digest('hex'),
          status: 'UPLOADED',
          embeddingModel: 'jina-embeddings-v4',
          equipmentId: equipment?.id,
          labId: lab?.id,
          documentType,
        },
      });
    } catch (error) {
      try {
        await this.r2.deleteObject(uploaded.key);
      } catch (cleanupError) {
        this.logger.error(
          `R2 cleanup failed for ${uploaded.key}`,
          cleanupError,
        );
      }

      throw error;
    }

    await this.documentProducer.addSendProcessingDocument(document.id);

    return { ...document, sizeBytes: document.sizeBytes.toString() };
  }
}
