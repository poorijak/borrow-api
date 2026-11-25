import { Module } from '@nestjs/common';
import { ConversationService } from './conversation.service';
import { ConversationController } from './conversation.controller';
import { SearchModule } from '../search/search.module';
import { EquipmentModule } from '../equipment/equipment.module';

@Module({
  imports: [SearchModule, EquipmentModule],
  controllers: [ConversationController],
  providers: [ConversationService],
})
export class ConversationModule {}
