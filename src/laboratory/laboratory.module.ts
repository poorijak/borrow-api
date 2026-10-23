import { Module } from '@nestjs/common';
import { LaboratoryService } from './laboratory.service';
import { LaboratoryController } from './laboratory.controller';
import { R2Module } from 'src/common/cloudflare/r2.module';
import { LaboratoryGateway } from './laboratory.gateway';

@Module({
  imports: [R2Module],
  controllers: [LaboratoryController],
  providers: [LaboratoryService, LaboratoryGateway],
  exports: [LaboratoryService, LaboratoryGateway],
})
export class LaboratoryModule {}
