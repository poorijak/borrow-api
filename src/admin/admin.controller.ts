import {
  Controller,
  Get,
  Post,
  Body,
  Patch,
  Param,
  Delete,
  UseGuards,
} from '@nestjs/common';
import { AdminService } from './admin.service';
import { CreateAdminDto } from './dto/create-admin.dto';
import { UpdateAdminDto } from './dto/update-admin.dto';
import { AuthGuard } from '@nestjs/passport';
import { RoleGuard } from '../common/guards/role.guard';
import { Roles } from 'src/common/decorators/role.decorator';
import { Role } from './role.enum';

@Controller('admin')
@UseGuards(AuthGuard('jwt'), RoleGuard)
@Roles(Role.ADMIN)
export class AdminController {
  constructor(private readonly adminService: AdminService) {}

  @Get()
  @Roles(Role.ADMIN, Role.MODERATOR)
  testAdmin() {
    return { message: 'hello' };
  }

  @Get('/findAll')
  @Roles(Role.ADMIN, Role.MODERATOR)
  findAll() {
    return this.adminService.findAll();
  }

  @Get(':id')
  @Roles(Role.ADMIN, Role.MODERATOR)
  findOne(@Param('id') id: string) {
    return this.adminService.findOne(+id);
  }

  @Delete(':id')
  remove(@Param('id') id: string) {
    return this.adminService.remove(+id);
  }
}
