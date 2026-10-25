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
import { GetEquipmentAvailableQuery } from './dto/get-equipment-available-query.dto';
import { GetEquipmentsQueryDto } from './dto/get-equipments-query.dto';
import {
  EquipmentEntity,
  EquipmentTagEntity,
} from './entities/equipment.entity';
import { AuthGuard } from '@nestjs/passport';
import { RoleGuard } from 'src/common/guards/role.guard';
import { Roles } from 'src/common/decorators/role.decorator';
import { Role } from 'src/admin/role.enum';
import { ApiBody, ApiParam, ApiResponse } from '@nestjs/swagger';
import {
  CategoriesResponse,
  CategoryDetailResponse,
} from '@/category/entities/category.entity';

@Controller('equipment')
@UseGuards(AuthGuard('jwt'), RoleGuard)
@Roles(Role.ADMIN, Role.INSTRUCTOR)
export class EquipmentController {
  constructor(private readonly equipmentService: EquipmentService) {}

  @Post()
  @Roles(Role.ADMIN)
  @ApiBody({
    schema: {
      type: 'object',
      required: ['title', 'description', 'subCategoryId', 'imageKey'],
      properties: {
        title: { type: 'string', example: 'กล้อง DSLR' },
        description: { type: 'string', example: 'คำอธิบาย' },
        subCategoryId: { type: 'string', example: 'abc-123' },
        imageKey: { type: 'string', example: 'uploads/image.jpg' },
        equipmentId: { type: 'string', description: 'มีค่า = Update mode' },
        tagName: { type: 'string', description: '⚠️ Required เมื่อ Create' },
        totalStock: { type: 'number', description: '⚠️ Required เมื่อ Create' },
        status: { type: 'string', enum: ['active', 'inactive'] },
      },
    },
  })
  create(@Body(new ZodValidationPipe(equipmentSchema)) body: EquipmentValue) {
    return this.equipmentService.create(body);
  }

  @Patch(':id')
  @Roles(Role.ADMIN)
  @ApiBody({
    schema: {
      type: 'object',
      required: ['title', 'description', 'subCategoryId', 'imageKey'],
      properties: {
        title: { type: 'string', example: 'กล้อง DSLR' },
        description: { type: 'string', example: 'คำอธิบาย' },
        subCategoryId: { type: 'string', example: 'abc-123' },
        imageKey: { type: 'string', example: 'uploads/image.jpg' },
        equipmentId: { type: 'string', description: 'มีค่า = Update mode' },
        status: { type: 'string', enum: ['active', 'inactive'] },
      },
    },
  })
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
  @ApiResponse({
    status: 200,
    type: EquipmentEntity,
    description: 'Paginated list of equipment',
  })
  @Roles(Role.ADMIN, Role.INSTRUCTOR, Role.MODERATOR, Role.STUDENT)
  async findAll(
    @Query() query: GetEquipmentsQueryDto,
  ): Promise<EquipmentEntity> {
    return this.equipmentService.getPaginatedEquipment(query);
  }

  @Get('/equipmentTag/:equipmentId')
  @Roles(Role.ADMIN, Role.INSTRUCTOR, Role.MODERATOR, Role.STUDENT)
  @ApiParam({ name: 'equipmentId', type: String, description: 'Equipment ID' })
  @ApiResponse({
    status: 200,
    type: [EquipmentTagEntity],
    description: 'Get all tags for equipment',
  })
  async findEquipementTag(@Param('equipmentId') id: string) {
    return this.equipmentService.getEquipmentTag(id);
  }

  @Get(':categoryId/available')
  @ApiParam({
    name: 'categoryId',
    type: String,
    description: 'Category Id',
    example: 'cat-lens-001',
  })
  @ApiResponse({
    status: 200,
    type: CategoryDetailResponse,
    description: 'Get available equipment by category ID and date range',
  })
  @Roles(Role.ADMIN, Role.INSTRUCTOR, Role.MODERATOR, Role.STUDENT)
  async findEquipmentAvalible(
    @Param('categoryId') categoryId: string,
    @Query() query: GetEquipmentAvailableQuery,
  ) {
    return this.equipmentService.getEquipmentAvailable(categoryId, query);
  }

  @Get(':categoryId')
  @Roles(Role.ADMIN, Role.INSTRUCTOR, Role.MODERATOR, Role.STUDENT)
  @ApiParam({ name: 'categoryId', type: String, description: 'Category ID' })
  @ApiResponse({
    status: 200,
    type: CategoriesResponse,
    description: 'Get equipment by category ID',
  })
  async findByCategoryId(@Param('categoryId') id: string) {
    return this.equipmentService.getEquipmentByCategoryId({
      id,
    });
  }

  @Post('/equipmentTag')
  @Roles(Role.ADMIN)
  @ApiBody({
    schema: {
      type: 'object',
      required: ['equipmentId', 'tagCode'],
      properties: {
        equipmentId: { type: 'string', example: 'clx-equipment-1' },
        tagCode: { type: 'string', example: 'CMM-CAM-001' },
      },
    },
  })
  @ApiResponse({
    status: 201,
    type: EquipmentTagEntity,
    description: 'Equipment tag created',
  })
  createEquipmentTag(
    @Body(new ZodValidationPipe(createEquipmentTagSchema))
    body: CreateEquipmentTagValue,
  ) {
    return this.equipmentService.createEquipmentTag(body);
  }
  @Patch('/equipmentTag/:id/status')
  @Roles(Role.ADMIN)
  @ApiParam({ name: 'id', type: String, description: 'Tag ID' })
  @ApiBody({
    schema: {
      type: 'object',
      required: ['status'],
      properties: {
        status: {
          type: 'string',
          enum: ['available', 'borrowed', 'maintenance', 'lost', 'retired'],
          example: 'available',
        },
      },
    },
  })
  @ApiResponse({ status: 200, description: 'Tag status updated' })
  async updateEquipmentTagStatus(
    @Param('id') id: string,
    @Body(new ZodValidationPipe(updateEquipmentTagStatusSchema))
    data: UpdateEquipmentTagStatusValue,
  ) {
    return this.equipmentService.updateEquipmentTagStatus(id, data);
  }

  @Delete('/equipmentTag/:id')
  @Roles(Role.ADMIN)
  @ApiParam({ name: 'id', type: String, description: 'Tag ID' })
  @ApiResponse({ status: 200, description: 'Tag deleted' })
  async deleteEquipmentTag(@Param('id') id: string) {
    return this.equipmentService.deleteEquipmentTag(id);
  }

  @Patch(':id/status')
  @Roles(Role.ADMIN)
  @ApiParam({ name: 'id', type: String, description: 'Equipment ID' })
  @ApiBody({
    schema: {
      type: 'object',
      required: ['status'],
      properties: {
        status: {
          type: 'string',
          enum: ['active', 'inactive'],
          example: 'active',
        },
      },
    },
  })
  @ApiResponse({ status: 200, description: 'Equipment status updated' })
  async updateStatus(
    @Param('id') id: string,
    @Body(new ZodValidationPipe(updateStatusSchema)) data: UpdateStatusSchema,
  ) {
    return this.equipmentService.updateEquipmentStatus(id, data);
  }

  @Delete(':id')
  @Roles(Role.ADMIN)
  @ApiParam({ name: 'id', type: String, description: 'Equipment ID' })
  @ApiResponse({ status: 200, description: 'Equipment deleted' })
  async deleteEquipment(@Param('id') id: string) {
    return this.equipmentService.deleteEquipment(id);
  }
}
