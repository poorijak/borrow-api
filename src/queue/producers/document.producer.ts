import { InjectQueue } from '@nestjs/bullmq';
import { Injectable, Logger } from '@nestjs/common';
import { Queue } from 'bullmq';

@Injectable()
export class DocumentProducer {
  private readonly logger = new Logger(DocumentProducer.name);

  constructor(
    @InjectQueue('document-rag')
    private readonly documentRagQueue: Queue,
  ) {}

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
