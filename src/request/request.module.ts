import { RequestGateway } from './request.gateway';
import { Module } from '@nestjs/common';
import { RequestService } from './request.service';
import { RequestController } from './request.controller';
import { CourseService } from 'src/course/course.service';
import { UserService } from 'src/user/user.service';
import { EquipmentModule } from '@/equipment/equipment.module';
import { EquipmentSetModule } from '@/equipment-set/equipment-set.module';
import { LaboratoryModule } from '@/laboratory/laboratory.module';

@Module({
  imports: [EquipmentModule, EquipmentSetModule, LaboratoryModule],
  controllers: [RequestController],
  providers: [RequestService, CourseService, UserService, RequestGateway],
  exports: [RequestGateway],
})
export class RequestModule {}
