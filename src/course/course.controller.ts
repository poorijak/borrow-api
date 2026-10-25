import {
  Controller,
  Get,
  Post,
  Body,
  Query,
  Patch,
  Param,
  Delete,
  UseGuards,
} from '@nestjs/common';
import { CourseService } from './course.service';
import {
  courseFormSchema,
  type UpdateStatusSchema,
  updateStatusSchema,
  type CourseValue,
} from '@/schemas';
import { ActiveStatus } from '@prisma/client';
import { ZodValidationPipe } from 'src/common/pipe/zod-validator';
import { GetCourseQueryDTO } from './dto/get-course-query.dto';
import { AuthGuard } from '@nestjs/passport';
import { RoleGuard } from 'src/common/guards/role.guard';
import { Roles } from 'src/common/decorators/role.decorator';
import { Role } from 'src/admin/role.enum';
import { ApiBody, ApiParam, ApiResponse, ApiTags } from '@nestjs/swagger';
import {
  CourseEntity,
  CourseListEntity,
  CourseResponse,
} from './entities/course.entity';

@ApiTags('Course')
@Controller('course')
@UseGuards(AuthGuard('jwt'), RoleGuard)
@Roles(Role.ADMIN, Role.INSTRUCTOR)
export class CourseController {
  constructor(private readonly courseService: CourseService) {}

  @Post()
  @Roles(Role.ADMIN)
  @ApiBody({
    schema: {
      type: 'object',
      required: ['label', 'code'],
      properties: {
        label: { type: 'string', example: 'การถ่ายภาพขั้นสูง' },
        code: { type: 'string', example: 'CMM101' },
      },
    },
  })
  @ApiResponse({
    status: 201,
    type: CourseEntity,
    description: 'Course created',
  })
  create(@Body(new ZodValidationPipe(courseFormSchema)) body: CourseValue) {
    return this.courseService.create({
      label: body.label,
      code: body.code,
      status: ActiveStatus.active,
    });
  }

  @Patch(':id')
  @Roles(Role.ADMIN)
  @ApiParam({ name: 'id', type: String, description: 'Course ID' })
  @ApiBody({
    schema: {
      type: 'object',
      properties: {
        label: { type: 'string', example: 'การถ่ายภาพขั้นสูง (แก้ไข)' },
        code: { type: 'string', example: 'CMM101' },
      },
    },
  })
  @ApiResponse({
    status: 200,
    type: CourseEntity,
    description: 'Course updated',
  })
  update(
    @Body(new ZodValidationPipe(courseFormSchema)) body: CourseValue,
    @Param('id') id: string,
  ) {
    return this.courseService.udpate(id, body);
  }

  @Get()
  @Roles(Role.ADMIN, Role.MODERATOR)
  @ApiResponse({
    status: 200,
    type: CourseResponse,
    description: 'Get paginated courses',
  })
  findAll(@Query() query: GetCourseQueryDTO) {
    return this.courseService.getPaginatedCourse(query);
  }

  @Patch(':id/status')
  @Roles(Role.ADMIN)
  @ApiParam({ name: 'id', type: String, description: 'Course ID' })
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
  @ApiResponse({ status: 200, description: 'Course status updated' })
  updateStatus(
    @Param('id') id: string,
    @Body(new ZodValidationPipe(updateStatusSchema)) body: UpdateStatusSchema,
  ) {
    return this.courseService.updateStatus(id, body);
  }

  @Get('/list')
  @Roles(Role.ADMIN, Role.INSTRUCTOR, Role.MODERATOR, Role.STUDENT)
  @ApiResponse({
    status: 200,
    type: [CourseListEntity],
    description: 'Get all active courses with display name',
  })
  findCourseList() {
    return this.courseService.findList();
  }

  @Delete(':id')
  @Roles(Role.ADMIN)
  @ApiParam({ name: 'id', type: String, description: 'Course ID' })
  @ApiResponse({ status: 200, description: 'Course deleted' })
  delete(@Param('id') id: string) {
    return this.courseService.deleteCourse(id);
  }
}
