import { BullModule } from '@nestjs/bullmq';
import { Module } from '@nestjs/common';
import { MailProducer } from './producers/mail.producer';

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
    ),
  ],
  providers: [MailProducer],
  exports: [BullModule, MailProducer],
})
export class QueueModuel {}
