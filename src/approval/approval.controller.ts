import { Body, Controller, Get, Param, Patch, UseGuards } from '@nestjs/common';
import { ApprovalService } from './approval.service';
import { UpdateApprovalDto } from './dto/update-approval.dto';
import { JwtAuthGuard } from 'src/common/guards/jwt-auth.guard';
import { GetUser } from 'src/common/guards/getUser';
import type { AuthUser } from '@/types';
import {
  ApiBody,
  ApiExtraModels,
  ApiParam,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import {
  ApprovalEquipmentItemEntity,
  ApprovalEquipmentSetItemEntity,
  FindRequestApprovalResponseEntity,
} from './entities/approval.entity';

@ApiTags('Approval')
@Controller('approval')
@ApiExtraModels(ApprovalEquipmentItemEntity, ApprovalEquipmentSetItemEntity)
export class ApprovalController {
  constructor(private readonly approvalService: ApprovalService) {}

  @Get(':token')
  @UseGuards(JwtAuthGuard)
  @ApiParam({ name: 'token', type: String, description: 'Approval Token' })
  @ApiResponse({
    status: 200,
    type: FindRequestApprovalResponseEntity,
    description: 'Get approval request detail by token',
  })
  findAll(@Param('token') token: string, @GetUser() user: AuthUser) {
    return this.approvalService.findRequest(token, user);
  }

  @Patch(':token/status')
  @UseGuards(JwtAuthGuard)
  @ApiParam({ name: 'token', type: String, description: 'Approval Token' })
  @ApiBody({
    type: UpdateApprovalDto,
    description: 'Update approval status (approve / reject)',
  })
  @ApiResponse({ status: 200, description: 'Approval status updated' })
  async updateStatus(
    @Param('token') token: string,
    @Body() body: UpdateApprovalDto,
    @GetUser() user: AuthUser,
  ) {
    return this.approvalService.updateSubRequestStatus(token, user, body);
  }
}
