import { BullModule } from '@nestjs/bullmq';
import { Module } from '@nestjs/common';
import { MailProducer } from './producers/mail.producer';
import { DocumentProducer } from './producers/document.producer';

@Module({
  imports: [
    BullModule.registerQueue(
      {
        name: 'pdf',
        defaultJobOptions: {
          attempts: 3,
          backoff: { type: 'exponential', delay: 3000 },
          removeOnComplete: true,
        },
      },
      {
        name: 'mail',
        defaultJobOptions: {
          attempts: 3,
          backoff: { type: 'exponential', delay: 3000 },
          removeOnComplete: true,
        },
      },
      {
        name: 'document-rag',
        defaultJobOptions: {
          attempts: 3,
          backoff: { type: 'exponential', delay: 3000 },
          removeOnComplete: true,
        },
      },
    ),
  ],
  providers: [MailProducer, DocumentProducer],
  exports: [BullModule, MailProducer, DocumentProducer],
})
export class QueueModuel {}
