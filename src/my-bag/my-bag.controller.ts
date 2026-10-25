import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  UseGuards,
} from '@nestjs/common';
import { MyBagService } from './my-bag.service';
import { AddEquipmentSetItemsToBagDto } from './dto/add-equipment-set-items-to-bag.dto';
import { AddToBagDto } from './dto/add-to-bag.dto';
import { AuthGuard } from '@nestjs/passport';
import { RoleGuard } from 'src/common/guards/role.guard';
import { Roles } from 'src/common/decorators/role.decorator';
import { Role } from 'src/admin/role.enum';
import {
  ApiBody,
  ApiOperation,
  ApiParam,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import { BorrowBagEntity } from './entities/bag.entity';
import { GetUser } from 'src/common/guards/getUser';
import type { AuthUser } from '@/types';

@ApiTags('My Bag')
@Controller('bag')
@UseGuards(AuthGuard('jwt'), RoleGuard)
@Roles(Role.ADMIN, Role.INSTRUCTOR, Role.MODERATOR, Role.STUDENT)
export class MyBagController {
  constructor(private readonly myBagService: MyBagService) {}

  @Post('addToBag')
  @ApiBody({
    type: AddToBagDto,
    description: 'Add equipment or lab item to user bag',
  })
  @ApiResponse({ status: 201, description: 'Item added to bag' })
  addToCart(@Body() body: AddToBagDto, @GetUser() user: AuthUser) {
    const targetUserId = body.userId ?? user.userId;
    return this.myBagService.addtoBag(targetUserId, body);
  }

  @Post('equipment-set/items')
  @ApiOperation({
    description:
      'เพิ่มอุปกรณ์แต่ละชนิดตาม quantity ที่กำหนดในเซ็ต หากมีรายการเดิมในช่วงวันเดียวกันจะเพิ่มจำนวนตาม quantity ตรวจสอบ tag ที่ว่างตลอดช่วงยืม–คืนก่อนบันทึกทั้งหมดใน transaction',
  })
  @ApiBody({ type: AddEquipmentSetItemsToBagDto })
  @ApiResponse({
    status: 201,
    type: BorrowBagEntity,
    description:
      'เพิ่มรายการสำเร็จ คืนข้อมูลกระเป๋าที่อัปเดตแล้ว และส่ง event bag:updated',
  })
  @ApiResponse({
    status: 400,
    description:
      'ข้อมูลไม่ถูกต้อง ไม่พบผู้ใช้หรือเซ็ต สต็อกไม่พอในช่วงวันที่เลือก หรือซ้ำกับอุปกรณ์ในเซ็ตที่อยู่ในกระเป๋าช่วงวันเดียวกัน',
  })
  @ApiResponse({ status: 401, description: 'ไม่มี JWT หรือ JWT ไม่ถูกต้อง' })
  @ApiResponse({ status: 403, description: 'ไม่มีสิทธิ์เข้าถึง endpoint' })
  @ApiResponse({ status: 404, description: 'ไม่พบกระเป๋าหรืออุปกรณ์ในระบบ' })
  addEquipmentSetItemsToBag(
    @Body() body: AddEquipmentSetItemsToBagDto,
    @GetUser() user: AuthUser,
  ) {
    return this.myBagService.addEquipmentSetItemsToBag(body, user.userId);
  }

  @Get('me')
  @ApiResponse({
    status: 200,
    type: BorrowBagEntity,
    description: 'Get current user borrow bag with items',
  })
  findMyBag(@GetUser() user: AuthUser) {
    return this.myBagService.getMyBag(user.userId);
  }

  @Get(':userId')
  @ApiParam({ name: 'userId', type: String, description: 'User ID' })
  @ApiResponse({
    status: 200,
    type: BorrowBagEntity,
    description: 'Get user borrow bag with items',
  })
  findBag(@Param('userId') userId: string) {
    return this.myBagService.getMyBag(userId);
  }

  @Patch(':itemId/increment')
  @ApiParam({ name: 'itemId', type: String, description: 'Bag Item ID' })
  @ApiResponse({ status: 200, description: 'Quantity incremented' })
  updateIncrementCount(@Param('itemId') itemId: string) {
    return this.myBagService.updateBagItem(itemId, 'inc');
  }

  @Patch(':itemId/decrement')
  @ApiParam({ name: 'itemId', type: String, description: 'Bag Item ID' })
  @ApiResponse({ status: 200, description: 'Quantity decremented' })
  updateDecrementCount(@Param('itemId') itemId: string) {
    return this.myBagService.updateBagItem(itemId, 'dec');
  }

  @Delete('/equipment/:itemId')
  @ApiParam({
    name: 'itemId',
    type: String,
    description: 'Equipment Item ID in bag',
  })
  @ApiResponse({ status: 200, description: 'Equipment removed from bag' })
  deleteEquipmentItem(@Param('itemId') itemId: string) {
    return this.myBagService.deleteBagItem(itemId, 'equipment');
  }

  @Delete('/lab/:itemId')
  @ApiParam({ name: 'itemId', type: String, description: 'Lab Item ID in bag' })
  @ApiResponse({ status: 200, description: 'Lab booking removed from bag' })
  deleteLabItem(@Param('itemId') itemId: string) {
    return this.myBagService.deleteBagItem(itemId, 'lab');
  }

  @Delete('/set/:itemId')
  @ApiParam({
    name: 'itemId',
    type: String,
    description: 'Equipment Set Item ID in bag',
  })
  @ApiResponse({
    status: 200,
    description: 'Equipment Set removed from bag',
  })
  deleteEquipmentSetItem(@Param('itemId') itemId: string) {
    return this.myBagService.deleteBagItem(itemId, 'equipmentSet');
  }

  @Patch(':type/:itemId/select')
  @ApiParam({
    name: 'type',
    enum: ['equipment', 'lab', 'equipmentSet'],
    description: 'Item type',
  })
  @ApiParam({ name: 'itemId', type: String, description: 'Item ID' })
  @ApiResponse({ status: 200, description: 'Item selection toggled' })
  seletedEquipmentItem(
    @Param('itemId') itemId: string,
    @Param('type') type: 'equipment' | 'lab' | 'equipmentSet',
  ) {
    return this.myBagService.selectedBagItem(itemId, type);
  }

  @Patch(':type/:bagId/select-all')
  @ApiParam({
    name: 'type',
    enum: ['equipment', 'lab', 'equipmentSet'],
    description: 'Item type',
  })
  @ApiParam({ name: 'bagId', type: String, description: 'Bag ID' })
  @ApiResponse({ status: 200, description: 'Select/unselect all items in bag' })
  selectAll(
    @Param('bagId') bagId: string,
    @Param('type') type: 'equipment' | 'lab' | 'equipmentSet',
  ) {
    return this.myBagService.selectAllBagItem(bagId, type);
  }

  @Patch(':type/:bagId/unselect-all')
  @ApiParam({
    name: 'type',
    enum: ['equipment', 'lab', 'equipmentSet'],
    description: 'Item type',
  })
  @ApiParam({ name: 'bagId', type: String, description: 'Bag ID' })
  @ApiResponse({ status: 200, description: 'Unselect all items in bag' })
  unselectAll(
    @Param('bagId') bagId: string,
    @Param('type') type: 'equipment' | 'lab' | 'equipmentSet',
  ) {
    return this.myBagService.selectAllBagItem(bagId, type);
  }
}
