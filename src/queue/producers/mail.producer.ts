import { InjectQueue } from '@nestjs/bullmq';
import { Injectable, Logger } from '@nestjs/common';
import { Queue } from 'bullmq';

@Injectable()
export class MailProducer {
  private readonly logger = new Logger(MailProducer.name);

  constructor(
    @InjectQueue('mail')
    private readonly mailQueue: Queue,
  ) {}

  async addSendEmailJob(requestId: string) {
    this.logger.log(`Adding email job to queue for requestId: ${requestId}`);

    const job = await this.mailQueue.add(
      'send-borrow-request',
      { requestId },
      { jobId: `mail-${requestId}` },
    );

    return job;
  }
}
