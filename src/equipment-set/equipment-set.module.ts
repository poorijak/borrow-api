import { Module } from '@nestjs/common';
import { EquipmentSetService } from './equipment-set.service';
import { EquipmentSetController } from './equipment-set.controller';
import { EquipmentGateway } from '@/equipment/equipment.gateway';
import { R2Module } from '@/common/cloudflare/r2.module';

@Module({
  imports: [R2Module],
  controllers: [EquipmentSetController],
  providers: [EquipmentSetService, EquipmentGateway],
})
export class EquipmentSetModule {}
