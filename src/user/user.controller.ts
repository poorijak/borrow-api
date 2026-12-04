import {
  Controller,
  Get,
  Body,
  Patch,
  Param,
  Query,
  UseGuards,
} from '@nestjs/common';
import { UserService } from './user.service';
import { GetStaffQueryDto } from './dto/get-staff-query.dto';
import { GetStudentQueryDto } from './dto/get-student-query.dto';
import { UpdateUserRoleDto } from './dto/update-user-role.dto';
import { AuthGuard } from '@nestjs/passport';
import { RoleGuard } from 'src/common/guards/role.guard';
import { Roles } from 'src/common/decorators/role.decorator';
import { Role } from 'src/admin/role.enum';
import { ZodValidationPipe } from 'src/common/pipe/zod-validator';
import { updateUserRole } from '@/schemas';
import { ApiBody, ApiParam, ApiResponse, ApiTags } from '@nestjs/swagger';
import {
  BaseUserEntity,
  StaffResponse,
  UserProfileEntity,
  UserResponse,
} from './entities/user.entity';
import { GetUser } from '@/common/guards/getUser';
import { type AuthUser } from '@/types';

@ApiTags('User')
@Controller('user')
@UseGuards(AuthGuard('jwt'), RoleGuard)
@Roles(Role.ADMIN)
export class UserController {
  constructor(private readonly userService: UserService) {}

  @Get('/student')
  @Roles(Role.ADMIN, Role.MODERATOR)
  @ApiResponse({
    status: 200,
    type: UserResponse,
    description: 'Get paginated students list',
  })
  findStudents(@Query() query: GetStudentQueryDto) {
    return this.userService.getPaginatedStudent(query);
  }

  @Get('/userProfile')
  @Roles(Role.ADMIN, Role.MODERATOR, Role.INSTRUCTOR, Role.STUDENT)
  @ApiResponse({
    status: 200,
    type: UserProfileEntity,
    description: 'Get current user profile',
    nullable: true,
  })
  findUserProfile(@GetUser() currentUser: AuthUser) {
    return this.userService.getUserProfile(currentUser);
  }

  @Get('/staff')
  @Roles(Role.ADMIN, Role.MODERATOR)
  @ApiResponse({
    status: 200,
    type: StaffResponse,
    description: 'Get paginated staffs list',
  })
  findStaffs(@Query() query: GetStaffQueryDto) {
    return this.userService.getPaginatedStaff(query);
  }

  @Get('/instrutor')
  @Roles(Role.ADMIN, Role.MODERATOR, Role.STUDENT, Role.INSTRUCTOR)
  @ApiResponse({
    status: 200,
    type: [BaseUserEntity],
    description: 'Get all instructors',
  })
  findInStrutors() {
    return this.userService.findInstrutorMany();
  }

  @Patch(':id')
  @Roles(Role.ADMIN)
  @ApiParam({ name: 'id', type: String, description: 'User ID' })
  @ApiBody({
    schema: {
      type: 'object',
      required: ['role'],
      properties: {
        role: {
          type: 'string',
          enum: ['administrater', 'moderater', 'student', 'instructor'],
          example: 'instructor',
        },
      },
    },
  })
  @ApiResponse({ status: 200, description: 'User role updated' })
  updateUserRole(
    @Param('id') id: string,
    @Body(new ZodValidationPipe(updateUserRole)) body: UpdateUserRoleDto,
  ) {
    return this.userService.updateRole(id, { role: body.role });
  }
}
