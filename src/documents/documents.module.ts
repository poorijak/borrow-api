import { Module } from '@nestjs/common';
import { DocumentsService } from './documents.service';
import { DocumentsController } from './documents.controller';
import { R2Module } from '@/common/cloudflare/r2.module';
import { QueueModuel } from '@/queue/queue.module';
import { DocumentsGateway } from './documents.gateway';

@Module({
  imports: [R2Module, QueueModuel],
  controllers: [DocumentsController],
  providers: [DocumentsService, DocumentsGateway],
})
export class DocumentsModule {}
