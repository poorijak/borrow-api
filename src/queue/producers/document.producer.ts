import { InjectQueue } from '@nestjs/bullmq';
import {
  ConflictException,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { Queue } from 'bullmq';

@Injectable()
export class DocumentProducer {
  private readonly logger = new Logger(DocumentProducer.name);

  constructor(
    @InjectQueue('document-rag')
    private readonly documentRagQueue: Queue,
  ) {}

  async getProgress(documentId: string) {
    const job = await this.documentRagQueue.getJob(`pdf-${documentId}`);

    if (!job) {
      throw new NotFoundException('ไม่พบงานประมวลผล');
    }

    return {
      documentId,
      state: await job.getState(),
      progress: job.progress,
    };
  }

  async retryJob(documentId: string) {
    const job = await this.documentRagQueue.getJob(`pdf-${documentId}`);

    if (!job) {
      throw new NotFoundException('ไม่พบงานประมวลผล');
    }

    if (!(await job.isFailed())) {
      throw new ConflictException('งานนี้ไม่ได้อยู่ในสถานะ failed');
    }

    await job.retry();
    return {
      status: 'success',
      documentId,
    };
  }

  async removeDocumentJob(documentId: string) {
    const job = await this.documentRagQueue.getJob(`pdf-${documentId}`);
    if (!job) return;
    try {
      await job.remove();
    } catch (error) {
      if (await job.isActive()) {
        throw new ConflictException(
          'เอกสารกำลังประมวลผล กรุณารอให้เสร็จก่อนลบ',
        );
      }
      throw error;
    }
  }

  async addSendProcessingDocument(documentId: string) {
    this.logger.log(
      `Add embeddings job to queue for documentsId: ${documentId}`,
    );

    const job = await this.documentRagQueue.add(
      'processing-document',
      {
        documentId,
      },
      { jobId: `pdf-${documentId}` },
    );

    return job;
  }
}
