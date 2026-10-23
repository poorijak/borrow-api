import { Module } from '@nestjs/common';
import { EquipmentSetService } from './equipment-set.service';
import { EquipmentSetController } from './equipment-set.controller';
import { R2Module } from '@/common/cloudflare/r2.module';
import { EquipmentSetGateway } from './equipment-set.gateway';

@Module({
  imports: [R2Module],
  controllers: [EquipmentSetController],
  providers: [EquipmentSetService, EquipmentSetGateway],
  exports: [EquipmentSetService, EquipmentSetGateway],
})
export class EquipmentSetModule {}
