import {
  Controller,
  Get,
  Post,
  Body,
  Patch,
  Param,
  Delete,
  Query,
  UseGuards,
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
import {
  type UpdateStatusSchema,
  updateStatusSchema,
} from '@/schemas/category.schema';
import { GetEquipmentSetAvailableQuery } from './dto/get-equipment-set-available-query.dto';
import { GetEquipmentSetQueryDto } from './dto/get-equipment-set-query.dto';
import {
  ApiBody,
  ApiParam,
  ApiQuery,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import {
  EquipmentSetAvailableEntity,
  EquipmentSetEntity,
  EquipmentSetResponseEntity,
} from './entities/equipment-set.entity';
import { AuthGuard } from '@nestjs/passport';
import { RoleGuard } from '@/common/guards/role.guard';

@ApiTags('Equipment Set')
@Controller('equipment-set')
@UseGuards(AuthGuard('jwt'), RoleGuard)
@Roles(Role.ADMIN)
export class EquipmentSetController {
  constructor(private readonly equipmentSetService: EquipmentSetService) {}

  @Post()
  @Roles(Role.ADMIN)
  @ApiBody({
    schema: {
      type: 'object',
      required: ['title', 'imageKey'],
      properties: {
        title: { type: 'string', example: 'เซ็ตสตูดิโอถ่ายภาพ' },
        description: { type: 'string', example: 'ชุดอุปกรณ์ไฟและกล้องครบเซ็ต' },
        imageKey: { type: 'string', example: 'uploads/sets/set1.jpg' },
      },
    },
  })
  @ApiResponse({
    status: 201,
    type: EquipmentSetEntity,
    description: 'Equipment set created',
  })
  create(
    @Body(new ZodValidationPipe(equipmentSetSchema)) body: EquipmentSetVale,
  ) {
    return this.equipmentSetService.create(body);
  }

  @Get('available')
  @Roles(Role.ADMIN, Role.MODERATOR, Role.INSTRUCTOR, Role.STUDENT)
  @ApiQuery({
    name: 'bookingDate',
    type: String,
    example: '2024-07-03',
    description: 'วันที่เริ่มยืม',
  })
  @ApiQuery({
    name: 'returnDate',
    type: String,
    example: '2024-07-05',
    description: 'วันที่คืน',
  })
  @ApiResponse({
    status: 200,
    type: [EquipmentSetAvailableEntity],
    description:
      'Get equipment sets with availability for the given date range',
  })
  getEquipmentSetAvailable(
    @Query() query: GetEquipmentSetAvailableQuery,
  ): Promise<EquipmentSetAvailableEntity[]> {
    return this.equipmentSetService.getEquipmentSetsAvailable(query);
  }

  @Get()
  @Roles(Role.ADMIN, Role.MODERATOR, Role.INSTRUCTOR, Role.STUDENT)
  @ApiResponse({
    status: 200,
    type: EquipmentSetResponseEntity,
    description: 'Get paginated equipment sets',
  })
  findAll(
    @Query() query: GetEquipmentSetQueryDto,
  ): Promise<EquipmentSetResponseEntity> {
    return this.equipmentSetService.getEquipmentPaginated(query);
  }

  @Patch('/details')
  @Roles(Role.ADMIN)
  @ApiBody({
    schema: {
      type: 'object',
      required: ['id'],
      properties: {
        id: { type: 'string', example: 'set-001' },
        title: { type: 'string', example: 'เซ็ตสตูดิโอถ่ายภาพ (แก้ไข)' },
        description: { type: 'string', example: 'รายละเอียดใหม่' },
        imageKey: { type: 'string', example: 'uploads/sets/set1.jpg' },
      },
    },
  })
  @ApiResponse({
    status: 200,
    type: EquipmentSetEntity,
    description: 'Equipment set updated',
  })
  updateEquipmentSetDetail(
    @Body(new ZodValidationPipe(equipmentSetSchema))
    body: EquipmentSetVale,
  ) {
    return this.equipmentSetService.updateEquipmentSetDetails(body);
  }

  @Patch(':id/status')
  @Roles(Role.ADMIN)
  @ApiParam({ name: 'id', type: String, description: 'Equipment Set ID' })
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
  @ApiResponse({ status: 200, description: 'Equipment set status updated' })
  updateStatus(
    @Param('id') id: string,
    @Body(new ZodValidationPipe(updateStatusSchema))
    data: UpdateStatusSchema,
  ) {
    return this.equipmentSetService.updateEquipmentSetStatus(id, data);
  }

  @Post('/equipmentItem')
  @Roles(Role.ADMIN)
  @ApiBody({
    schema: {
      type: 'object',
      required: ['setId', 'equipmentId', 'quantity'],
      properties: {
        setId: { type: 'string', example: 'set-001' },
        equipmentId: { type: 'string', example: 'eq-001' },
        quantity: { type: 'number', example: 2 },
      },
    },
  })
  @ApiResponse({ status: 201, description: 'Equipment added into set' })
  addEquipmentInSet(
    @Body(new ZodValidationPipe(addEquipmentInSetSchema))
    body: AddEquipmentInSetValue,
  ) {
    return this.equipmentSetService.addEquipmentInSet(body);
  }

  @Delete(':id')
  @Roles(Role.ADMIN)
  @ApiParam({ name: 'id', type: String, description: 'Equipment Set ID' })
  @ApiResponse({ status: 200, description: 'Equipment set deleted' })
  deleteEquipmentSet(@Param('id') id: string) {
    return this.equipmentSetService.deleteEquipmentSet(id);
  }
}
