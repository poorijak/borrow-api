import {
  Controller,
  Get,
  Post,
  Body,
  Patch,
  Param,
  Delete,
  Query,
} from '@nestjs/common';
import { EquipmentSetService } from './equipment-set.service';
import { Roles } from '@/common/decorators/role.decorator';
import { Role } from '@/admin/role.enum';
import { ZodValidationPipe } from '@/common/pipe/zod-validator';
import {
  addEquipmentInSetSchema,
  type AddEquipmentInSetValue,
  equipmentSetSchema,
  type EquipmentSetVale,
} from '@/schemas/equipment-set.schema';
import { GetEquipmentSetQueryDto } from './dto/equipment-set.dto';
import { EquipmentSetResponse } from '@/types';

@Controller('equipment-set')
export class EquipmentSetController {
  constructor(private readonly equipmentSetService: EquipmentSetService) {}

  @Post()
  @Roles(Role.ADMIN)
  create(
    @Body(new ZodValidationPipe(equipmentSetSchema)) body: EquipmentSetVale,
  ) {
    return this.equipmentSetService.create(body);
  }

  @Get()
  findAll(
    @Query() query: GetEquipmentSetQueryDto,
  ): Promise<EquipmentSetResponse> {
    return this.equipmentSetService.getEquipmentPaginated(query);
  }

  @Patch('/details')
  @Roles(Role.ADMIN, Role.MODERATOR)
  updateEquipmentSetDetail(
    @Body(new ZodValidationPipe(equipmentSetSchema))
    body: EquipmentSetVale,
  ) {
    return this.equipmentSetService.updateEquipmentSetDetails(body);
  }

  @Post('/equipmentItem')
  @Roles(Role.ADMIN, Role.MODERATOR)
  addEquipmentInSet(
    @Body(new ZodValidationPipe(addEquipmentInSetSchema))
    body: AddEquipmentInSetValue,
  ) {
    return this.equipmentSetService.addEquipmentInSet(body);
  }

  @Delete('item/:equipmentItemId')
  @Roles(Role.ADMIN, Role.MODERATOR)
  deleteEquipmentSetItem(@Param('equipmentItemId') equipmentItemId: string) {
    return this.equipmentSetService.deleteEquipmentSetItem(equipmentItemId);
  }

  @Delete(':id')
  @Roles(Role.ADMIN)
  deleteEquipmentSet(@Param('id') id: string) {
    return this.equipmentSetService.deleteEquipmentSet(id);
  }
}
