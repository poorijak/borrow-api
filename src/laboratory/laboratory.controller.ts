import {
  Controller,
  Get,
  Post,
  Body,
  Patch,
  Param,
  Query,
  Delete,
  UseGuards,
  ParseUUIDPipe,
} from '@nestjs/common';
import { LaboratoryService } from './laboratory.service';
import { ZodValidationPipe } from 'src/common/pipe/zod-validator';
import {
  laboratorySchema,
  type UpdateStatusSchema,
  updateStatusSchema,
  type LaboratoryValue,
} from '@/schemas';
import { GetLabAvailableQueryDto } from './dto/get-lab-available-query.dto';
import { GetLaboratoryQueryDto } from './dto/get-laboratory-query.dto';
import { GetMonthlyLaboratoryAvailableQueryDto } from './dto/get-monthly-laboratory-available-query.dto';
import { MonthlyLaboratoryAvailabilityEntity } from './entities/monthly-laboratory-available.entity';
import { AuthGuard } from '@nestjs/passport';
import { RoleGuard } from 'src/common/guards/role.guard';
import { Roles } from 'src/common/decorators/role.decorator';
import { Role } from 'src/admin/role.enum';
import {
  ApiBody,
  ApiParam,
  ApiResponse,
  ApiTags,
  ApiOperation,
} from '@nestjs/swagger';
import {
  LaboratoryAdminEntity,
  LaboratoryEntity,
  LaboratoryResponse,
} from './entities/laboratory.entity';

@ApiTags('Laboratory')
@Controller('laboratory')
@UseGuards(AuthGuard('jwt'), RoleGuard)
@Roles(Role.ADMIN)
export class LaboratoryController {
  constructor(private readonly laboratoryService: LaboratoryService) {}

  @Post()
  @Roles(Role.ADMIN)
  @ApiBody({
    schema: {
      type: 'object',
      required: ['name', 'labCode', 'imageKey'],
      properties: {
        name: { type: 'string', example: 'ห้องตัดต่อวิดีโอ 1' },
        labCode: { type: 'string', example: 'LAB-401' },
        imageKey: { type: 'string', example: 'uploads/labs/lab401.jpg' },
      },
    },
  })
  @ApiResponse({
    status: 201,
    type: LaboratoryAdminEntity,
    description: 'Laboratory created',
  })
  create(@Body(new ZodValidationPipe(laboratorySchema)) body: LaboratoryValue) {
    return this.laboratoryService.create({
      name: body.name,
      labCode: body.labCode,
      status: 'active',
      totalBorrowed: 0,
      image: body.imageKey,
    });
  }

  @Get()
  @Roles(Role.ADMIN, Role.INSTRUCTOR, Role.MODERATOR, Role.STUDENT)
  @ApiResponse({
    status: 200,
    type: [LaboratoryEntity],
    description: 'Get all laboratories',
  })
  getLabs() {
    return this.laboratoryService.getLaboratory();
  }

  @Get('available')
  @Roles(Role.ADMIN, Role.INSTRUCTOR, Role.MODERATOR, Role.STUDENT)
  @ApiResponse({
    status: 200,
    type: [LaboratoryEntity],
    description: 'Get available laboratories by date and slot',
  })
  getLabAvailable(@Query() query: GetLabAvailableQueryDto) {
    return this.laboratoryService.getLaboratoryWithAvailable(query);
  }

  @Get(':laboratoryId/monthly-availability')
  @Roles(Role.ADMIN, Role.INSTRUCTOR, Role.MODERATOR, Role.STUDENT)
  @ApiParam({ name: 'laboratoryId', type: String, format: 'uuid' })
  @ApiResponse({ status: 200, type: MonthlyLaboratoryAvailabilityEntity })
  @ApiResponse({
    status: 400,
    description: 'UUID หรือเดือน YYYY-MM ไม่ถูกต้อง',
  })
  @ApiResponse({ status: 401, description: 'ยังไม่ได้เข้าสู่ระบบ' })
  @ApiResponse({ status: 403, description: 'ไม่มีสิทธิ์ใช้งาน' })
  @ApiResponse({ status: 404, description: 'ไม่พบห้องปฏิบัติการที่เปิดใช้งาน' })
  getMonthlyLaboratoryAvailable(
    @Param('laboratoryId', ParseUUIDPipe) laboratoryId: string,
    @Query() query: GetMonthlyLaboratoryAvailableQueryDto,
  ): Promise<MonthlyLaboratoryAvailabilityEntity> {
    return this.laboratoryService.getMonthlyLaboratoryAvailable(
      laboratoryId,
      query.month,
    );
  }

  @Get('admin')
  @Roles(Role.ADMIN, Role.MODERATOR)
  @ApiResponse({
    status: 200,
    type: LaboratoryResponse,
    description: 'Get paginated laboratories for admin',
  })
  findAll(@Query() query: GetLaboratoryQueryDto) {
    return this.laboratoryService.getPaginatedLab(query);
  }

  @Patch(':id')
  @Roles(Role.ADMIN)
  @ApiParam({ name: 'id', type: String, description: 'Laboratory ID' })
  @ApiBody({
    schema: {
      type: 'object',
      properties: {
        name: { type: 'string', example: 'ห้องตัดต่อวิดีโอ 1 (แก้ไข)' },
        labCode: { type: 'string', example: 'LAB-401' },
        imageKey: { type: 'string', example: 'uploads/labs/lab401.jpg' },
        status: {
          type: 'string',
          enum: ['active', 'inactive'],
          example: 'active',
        },
      },
    },
  })
  @ApiResponse({
    status: 200,
    type: LaboratoryAdminEntity,
    description: 'Laboratory updated',
  })
  update(
    @Body(new ZodValidationPipe(laboratorySchema)) body: LaboratoryValue,
    @Param('id') id: string,
  ) {
    return this.laboratoryService.update(id, {
      name: body.name,
      image: body.imageKey,
      labCode: body.labCode,
      status: body.status,
    });
  }

  @Patch(':id/status')
  @Roles(Role.ADMIN)
  @ApiParam({ name: 'id', type: String, description: 'Laboratory ID' })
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
  @ApiResponse({ status: 200, description: 'Laboratory status updated' })
  updateStatus(
    @Param('id') id: string,
    @Body(new ZodValidationPipe(updateStatusSchema)) body: UpdateStatusSchema,
  ) {
    return this.laboratoryService.updateStatus(id, body);
  }

  @Delete(':id')
  @Roles(Role.ADMIN)
  @ApiParam({ name: 'id', type: String, description: 'Laboratory ID' })
  @ApiResponse({ status: 200, description: 'Laboratory deleted' })
  delete(@Param('id') id: string) {
    return this.laboratoryService.delete(id);
  }
}
