import {
  Controller,
  Get,
  Post,
  Body,
  Param,
  Query,
  Patch,
  Delete,
  UseGuards,
} from '@nestjs/common';
import { EquipmentService } from './equipment.service';
import { ZodValidationPipe } from 'src/common/pipe/zod-validator';
import {
  equipmentSchema,
  type UpdateStatusSchema,
  updateStatusSchema,
  type EquipmentValue,
  createEquipmentTagSchema,
  type CreateEquipmentTagValue,
  updateEquipmentTagStatusSchema,
  type UpdateEquipmentTagStatusValue,
} from '@/schemas';
import { EquipmentResponse } from '@/types';
import {
  GetEquipmentAvailableQuery,
  GetEquipmentsQueryDto,
} from './dto/EquipmentDto';
import { AuthGuard } from '@nestjs/passport';
import { RoleGuard } from 'src/common/guards/role.guard';
import { Roles } from 'src/common/decorators/role.decorator';
import { Role } from 'src/admin/role.enum';

@Controller('equipment')
@UseGuards(AuthGuard('jwt'), RoleGuard)
@Roles(Role.ADMIN, Role.INSTRUCTOR)
export class EquipmentController {
  constructor(private readonly equipmentService: EquipmentService) {}

  @Post()
  @Roles(Role.ADMIN)
  create(@Body(new ZodValidationPipe(equipmentSchema)) body: EquipmentValue) {
    return this.equipmentService.create(body);
  }

  @Patch(':id')
  @Roles(Role.ADMIN)
  updateEquipment(
    @Param('id') id: string,
    @Body(new ZodValidationPipe(equipmentSchema)) body: EquipmentValue,
  ) {
    return this.equipmentService.updateData(id, {
      title: body.title,
      description: body.description,
      mainImage: body.imageKey,
      status: body.status,
      category: {
        connect: {
          id: body.subCategoryId,
        },
      },
    });
  }
  @Get()
  @Roles(Role.ADMIN, Role.INSTRUCTOR, Role.MODERATOR, Role.STUDENT)
  async findAll(
    @Query() query: GetEquipmentsQueryDto,
  ): Promise<EquipmentResponse> {
    return this.equipmentService.getPaginatedEquipment(query);
  }

  @Get('/equipmentTag/:equipmentId')
  @Roles(Role.ADMIN, Role.INSTRUCTOR, Role.MODERATOR, Role.STUDENT)
  async findEquipementTag(@Param('equipmentId') id: string) {
    return this.equipmentService.getEquipmentTag(id);
  }

  @Get(':categoryId/available')
  @Roles(Role.ADMIN, Role.INSTRUCTOR, Role.MODERATOR, Role.STUDENT)
  async findEquipmentAvalible(
    @Param('categoryId') categoryId: string,
    @Query() query: GetEquipmentAvailableQuery,
  ) {
    return this.equipmentService.getEquipmentAvailable(categoryId, query);
  }

  @Get(':categoryId')
  @Roles(Role.ADMIN, Role.INSTRUCTOR, Role.MODERATOR, Role.STUDENT)
  async findByCategoryId(@Param('categoryId') id: string) {
    return this.equipmentService.getEquipmentByCategoryId({
      id,
    });
  }

  @Post('/equipmentTag')
  @Roles(Role.ADMIN)
  createEquipmentTag(
    @Body(new ZodValidationPipe(createEquipmentTagSchema))
    body: CreateEquipmentTagValue,
  ) {
    return this.equipmentService.createEquipmentTag(body);
  }

  @Patch('/equipmentTag/:id/status')
  @Roles(Role.ADMIN)
  async updateEquipmentTagStatus(
    @Param('id') id: string,
    @Body(new ZodValidationPipe(updateEquipmentTagStatusSchema))
    data: UpdateEquipmentTagStatusValue,
  ) {
    return this.equipmentService.updateEquipmentTagStatus(id, data);
  }

  @Delete('/equipmentTag/:id')
  @Roles(Role.ADMIN)
  async deleteEquipmentTag(@Param('id') id: string) {
    return this.equipmentService.deleteEquipmentTag(id);
  }

  @Patch(':id/status')
  @Roles(Role.ADMIN)
  async updateStatus(
    @Param('id') id: string,
    @Body(new ZodValidationPipe(updateStatusSchema)) data: UpdateStatusSchema,
  ) {
    return this.equipmentService.updateEquipmentStatus(id, data);
  }

  @Delete(':id')
  @Roles(Role.ADMIN)
  async deleteEquipment(@Param('id') id: string) {
    return this.equipmentService.deleteEquipment(id);
  }
}
