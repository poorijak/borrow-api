import { Module } from '@nestjs/common';
import { MyBagService } from './my-bag.service';
import { MyBagController } from './my-bag.controller';
import { UserModule } from 'src/user/user.module';
import { LaboratoryModule } from 'src/laboratory/laboratory.module';
import { EquipmentModule } from '@/equipment/equipment.module';
import { MyBagGateway } from './my-bag.gateway';

@Module({
  imports: [UserModule, LaboratoryModule, EquipmentModule],
  controllers: [MyBagController],
  providers: [MyBagService, MyBagGateway],
  exports: [MyBagGateway],
})
export class MyBagModule {}
