import { AddEquipmentItemDto } from './dto/add-equipment-item.dto';
import { CustomEquipmentItemDto } from './dto/replace-equipment-item.dto';
import { RequestUsageDto } from './dto/request-usage.dto';
import { ApproveRequestDto } from './dto/approve-request.dto';
import { RoleGuard } from '@/common/guards/role.guard';
import { Roles } from '@/common/decorators/role.decorator';
import { Role } from '@/admin/role.enum';
import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import { RequestService } from './request.service';
import { GetRequestsQueryDto } from './dto/get-requests-query.dto';
import { JwtAuthGuard } from 'src/common/guards/jwt-auth.guard';
import { GetUser } from 'src/common/guards/getUser';
import { type AuthUser, type User } from '@/types';
import { ApiBody, ApiParam, ApiResponse, ApiTags } from '@nestjs/swagger';
import { BorrowRequestResponse } from './entities/request.entity';
import { GetEquipmentTagAvailabilityQuery } from './dto/equipment-replacement-options.dto';
import { AuthGuard } from '@nestjs/passport';

@ApiTags('Request')
@Controller('request')
@UseGuards(AuthGuard('jwt'), RoleGuard)
@Roles(Role.ADMIN)
export class RequestController {
  constructor(private readonly requestService: RequestService) {}

  @Get(':requestId/equipment-items/upsert-equipment-detail-item')
  @UseGuards(JwtAuthGuard, RoleGuard)
  @Roles(Role.ADMIN, Role.MODERATOR)
  @ApiParam({ name: 'requestId', description: 'Request ID' })
  @ApiResponse({
    status: 200,
    description: 'Equipment options for adding a new request item',
  })
  getNewEquipmentItemOptions(
    @Param('requestId') requestId: string,
    @Query() query: GetEquipmentTagAvailabilityQuery,
  ) {
    return this.requestService.getEquipmentReplacementOptions(
      requestId,
      undefined,
      query,
    );
  }

  @Get(':requestId/equipment-items/:itemId/upsert-equipment-detail-item')
  @UseGuards(JwtAuthGuard, RoleGuard)
  @Roles(Role.ADMIN, Role.MODERATOR)
  @ApiParam({ name: 'requestId', description: 'Request ID' })
  @ApiParam({ name: 'itemId', description: 'Equipment request item ID' })
  @ApiResponse({
    status: 200,
    description: 'Equipment and tag availability for replacing a request item',
  })
  getEquipmentReplacementOptions(
    @Param('requestId') requestId: string,
    @Param('itemId') itemId: string,
    @Query() query: GetEquipmentTagAvailabilityQuery,
  ) {
    return this.requestService.getEquipmentReplacementOptions(
      requestId,
      itemId,
      query,
    );
  }

  @Patch(':requestId/equipment-items/:itemId')
  @UseGuards(JwtAuthGuard, RoleGuard)
  @Roles(Role.ADMIN)
  @ApiParam({ name: 'requestId', description: 'Request ID' })
  @ApiParam({ name: 'itemId', description: 'Equipment request item ID' })
  @ApiBody({ type: CustomEquipmentItemDto })
  @ApiResponse({
    status: 200,
    description:
      'Replace equipment and quantity, preserving the item ID and borrowing dates',
  })
  @ApiResponse({ status: 404, description: 'ไม่พบรายการในคำขอ' })
  @ApiResponse({
    status: 409,
    description: 'สถานะไม่ถูกต้อง อุปกรณ์ซ้ำ หรืออุปกรณ์ว่างไม่พอ',
  })
  replaceEquipmentItem(
    @Param('requestId') requestId: string,
    @Param('itemId') itemId: string,
    @Body() body: CustomEquipmentItemDto,
  ) {
    return this.requestService.replaceEquipmentItem(requestId, itemId, body);
  }

  @Post(':requestId/equipment-items')
  @UseGuards(JwtAuthGuard, RoleGuard)
  @Roles(Role.ADMIN)
  @ApiParam({ name: 'requestId', description: 'Request ID' })
  @ApiBody({ type: AddEquipmentItemDto })
  @ApiResponse({
    status: 201,
    description: 'Add an equipment item and allocate bookings when approved',
  })
  @ApiResponse({
    status: 400,
    description: 'อุปกรณ์ จำนวน หรือช่วงวันไม่ถูกต้อง',
  })
  @ApiResponse({ status: 404, description: 'ไม่พบรายละเอียดคำขออุปกรณ์' })
  @ApiResponse({
    status: 409,
    description: 'สถานะไม่ถูกต้อง รายการซ้ำ หรืออุปกรณ์ว่างไม่พอ',
  })
  addEquipmentItem(
    @Param('requestId') requestId: string,
    @Body() body: AddEquipmentItemDto,
  ) {
    return this.requestService.addEquipmentItem(requestId, body);
  }

  @Delete(':requestId/equipment-items/:itemId')
  @UseGuards(JwtAuthGuard, RoleGuard)
  @Roles(Role.ADMIN)
  @ApiParam({ name: 'requestId', description: 'Request ID' })
  @ApiParam({ name: 'itemId', description: 'Equipment request item ID' })
  @ApiResponse({
    status: 200,
    description: 'Delete an equipment item and release its approved bookings',
  })
  @ApiResponse({ status: 404, description: 'ไม่พบรายการในคำขอ' })
  @ApiResponse({
    status: 409,
    description:
      'สถานะไม่ถูกต้อง ข้อมูล booking ไม่พร้อม หรือเป็นรายการสุดท้าย',
  })
  deleteEquipmentItem(
    @Param('requestId') requestId: string,
    @Param('itemId') itemId: string,
  ) {
    return this.requestService.deleteEquipmentItem(requestId, itemId);
  }

  @Get('admin')
  @Roles(Role.ADMIN, Role.MODERATOR)
  @ApiResponse({
    status: 200,
    type: BorrowRequestResponse,
    description: 'Get paginated borrow requests for admin',
  })
  findAll(@Query() query: GetRequestsQueryDto) {
    return this.requestService.getPaginatedRequests(query);
  }

  @Get('me')
  @UseGuards(JwtAuthGuard)
  @Roles(Role.ADMIN, Role.MODERATOR, Role.INSTRUCTOR, Role.STUDENT)
  @ApiResponse({
    status: 200,
    type: BorrowRequestResponse,
    description: 'Get current user borrow requests',
  })
  findMyRequests(@GetUser() user: User, @Query() query: GetRequestsQueryDto) {
    return this.requestService.getMyPaginatedRequests(user.id, query);
  }

  @Get('me/:id')
  @Roles(Role.ADMIN, Role.MODERATOR, Role.INSTRUCTOR, Role.STUDENT)
  findMyRequestById(@Param('id') id: string, @GetUser() user: AuthUser) {
    return this.requestService.getRequestById(id, user.userId);
  }

  @Patch(':id/read')
  @UseGuards(JwtAuthGuard, RoleGuard)
  @Roles(Role.ADMIN, Role.MODERATOR)
  @ApiParam({ name: 'id', description: 'Request ID' })
  @ApiResponse({
    status: 200,
    description: 'Mark request as read by the admin team',
  })
  @ApiResponse({ status: 404, description: 'ไม่พบคำขอ' })
  markRead(@Param('id') id: string) {
    return this.requestService.markRequestRead(id);
  }

  @Patch(':id/approve')
  @UseGuards(JwtAuthGuard, RoleGuard)
  @Roles(Role.ADMIN, Role.MODERATOR)
  @ApiParam({ name: 'id', description: 'รหัส request หลัก' })
  @ApiBody({ type: ApproveRequestDto })
  @ApiResponse({
    status: 200,
    description:
      'บันทึก approved หรือ rejected พร้อม staffId, staffApprovedAt/staffRejectedAt และ rejectReason แล้วคำนวณสถานะ parent ตาม detail ทั้งหมด',
  })
  @ApiResponse({
    status: 400,
    description: 'ประเภทหรือสถานะไม่ถูกต้อง หรือไม่ได้ระบุ remark เมื่อปฏิเสธ',
  })
  @ApiResponse({ status: 401, description: 'กรุณาเข้าสู่ระบบ' })
  @ApiResponse({ status: 403, description: 'เฉพาะ admin หรือ moderator' })
  @ApiResponse({
    status: 404,
    description: 'ไม่พบ request หรือ detail ที่เลือก',
  })
  @ApiResponse({
    status: 409,
    description: 'detail ไม่ได้อยู่ในสถานะ pending_staff',
  })
  approveRequest(
    @Param('id') id: string,
    @Body() body: ApproveRequestDto,
    @GetUser() user: AuthUser,
  ) {
    return this.requestService.approveRequest(id, user.userId, body);
  }

  @Patch(':id/usage')
  @UseGuards(JwtAuthGuard, RoleGuard)
  @Roles(Role.ADMIN, Role.MODERATOR)
  @ApiParam({ name: 'id', description: 'รหัส request หลัก' })
  @ApiBody({
    type: RequestUsageDto,
    examples: {
      startEquipment: {
        summary: 'รับอุปกรณ์ไปใช้',
        value: { type: 'equipment', action: 'start' },
      },
      completeEquipment: {
        summary: 'คืนอุปกรณ์',
        value: { type: 'equipment', action: 'complete' },
      },
      startLab: {
        summary: 'เริ่มใช้ห้อง',
        value: { type: 'laboratory', action: 'start' },
      },
      completeLab: {
        summary: 'ใช้ห้องเสร็จ',
        value: { type: 'laboratory', action: 'complete' },
      },
    },
  })
  @ApiResponse({
    status: 200,
    description:
      'คืน request หลักที่อัปเดตแล้ว พร้อม equipmentDetail และ labBookingDetails โดยสถานะ parent คำนวณจาก detail ทั้งหมด',
  })
  @ApiResponse({
    status: 400,
    description:
      'type หรือ action ไม่ถูกต้อง ต้องใช้ action เป็น start หรือ complete',
  })
  @ApiResponse({ status: 401, description: 'กรุณาเข้าสู่ระบบ' })
  @ApiResponse({ status: 403, description: 'เฉพาะ admin หรือ moderator' })
  @ApiResponse({
    status: 404,
    description: 'ไม่พบ request หรือ detail ที่เลือก',
  })
  @ApiResponse({
    status: 409,
    description: 'สถานะปัจจุบันไม่สามารถเปลี่ยนตามการกระทำนี้ได้',
  })
  usageRequest(@Param('id') id: string, @Body() body: RequestUsageDto) {
    return this.requestService.usageRequest(id, body);
  }

  @Get(':id')
  @Roles(Role.ADMIN, Role.MODERATOR)
  @ApiParam({ name: 'id', type: String, description: 'Request ID' })
  @ApiResponse({
    status: 200,
    description: 'Get request detail by ID',
  })
  findById(@Param('id') id: string) {
    return this.requestService.getRequestById(id);
  }
}
