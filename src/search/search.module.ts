import { Module } from '@nestjs/common';
import { SearchService } from './search.service';
import { SearchController } from './search.controller';
import { GenerativeService } from './generative.service';
import { EmbedService } from './embed.service';
import { ConfigModule } from '@nestjs/config';
import { PrismaModule } from '../../prisma/prisma.module';
import { EquipmentModule } from '../equipment/equipment.module';
import { ChatbotToolsService } from './chatbot-tools.service';
import { PapedAiModule } from '../paped-ai/paped-ai.module';

@Module({
  imports: [ConfigModule, PrismaModule, EquipmentModule, PapedAiModule],
  controllers: [SearchController],
  providers: [
    SearchService,
    GenerativeService,
    EmbedService,
    ChatbotToolsService,
  ],
  exports: [SearchService],
})
export class SearchModule {}
