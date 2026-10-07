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
import { AddToBagDto } from './dto/create-my-bag.dto';
import { AuthGuard } from '@nestjs/passport';
import { RoleGuard } from 'src/common/guards/role.guard';
import { Roles } from 'src/common/decorators/role.decorator';
import { Role } from 'src/admin/role.enum';
import { ApiBody, ApiParam, ApiResponse, ApiTags } from '@nestjs/swagger';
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
