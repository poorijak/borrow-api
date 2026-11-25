import { Module } from '@nestjs/common';
import { PapedAiService } from './paped-ai.service';
import { PapedAiController } from './paped-ai.controller';

@Module({
  controllers: [PapedAiController],
  providers: [PapedAiService],
  exports: [PapedAiService],
})
export class PapedAiModule {}
