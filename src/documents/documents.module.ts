import { Module } from '@nestjs/common';
import { DocumentsService } from './documents.service';
import { DocumentsController } from './documents.controller';
import { R2Module } from '@/common/cloudflare/r2.module';
import { QueueModuel } from '@/queue/queue.module';

@Module({
  imports: [R2Module, QueueModuel],
  controllers: [DocumentsController],
  providers: [DocumentsService],
})
export class DocumentsModule {}
