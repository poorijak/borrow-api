import { Module } from '@nestjs/common';
import { EquipmentService } from '../equipment/equipment.service';
import { EquipmentController } from '../equipment/equipment.controller';
import { R2Module } from 'src/common/cloudflare/r2.module';
import { EquipmentGateway } from '../equipment/equipment.gateway';

@Module({
  imports: [R2Module],
  controllers: [EquipmentController],
  providers: [EquipmentService, EquipmentGateway],
  exports: [EquipmentService],
})
export class EquipmentModule {}
