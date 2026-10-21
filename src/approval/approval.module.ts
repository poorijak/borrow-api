import { ApprovalGateway } from './approval.gateway';
import { RequestModule } from '@/request/request.module';
import { Module } from '@nestjs/common';
import { ApprovalService } from './approval.service';
import { ApprovalController } from './approval.controller';
import { UserService } from 'src/user/user.service';
import { CourseService } from 'src/course/course.service';

@Module({
  imports: [RequestModule],
  controllers: [ApprovalController],
  providers: [ApprovalService, UserService, CourseService, ApprovalGateway],
  exports: [ApprovalGateway],
})
export class ApprovalModule {}
