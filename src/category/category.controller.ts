import {
  Controller,
  Post,
  Body,
  Get,
  Query,
  DefaultValuePipe,
  ParseIntPipe,
  Patch,
  Param,
  Delete,
  UsePipes,
  UseGuards,
} from '@nestjs/common';
import { CategoryService } from './category.service';
import {
  categorySchema,
  type CategoryValue,
  subCategoryFormSchema,
  type subCategoryValue,
  updateStatusSchema,
  type UpdateStatusSchema,
} from '@/schemas';
import { ActiveStatus } from '@prisma/client';
import { ZodValidationPipe } from 'src/common/pipe/zod-validator';
import { AuthGuard } from '@nestjs/passport';
import { RoleGuard } from 'src/common/guards/role.guard';
import { Roles } from 'src/common/decorators/role.decorator';
import { Role } from 'src/admin/role.enum';
import { ApiBody, ApiParam, ApiResponse, ApiTags } from '@nestjs/swagger';
import {
  Categories,
  CategoriesResponse,
  SubCategory,
  SubCategoriesResponse,
} from './entities/category.entity';

@ApiTags('Categories')
@UseGuards(AuthGuard('jwt'), RoleGuard)
@Roles(Role.ADMIN, Role.MODERATOR)
@Controller('categories')
export class CategoryController {
  constructor(private readonly categoryService: CategoryService) {}

  @Post()
  @Roles(Role.ADMIN)
  @ApiBody({
    schema: {
      type: 'object',
      required: ['title', 'imageKey'],
      properties: {
        title: { type: 'string', example: 'กล้องและอุปกรณ์ถ่ายทอดสด' },
        imageKey: { type: 'string', example: 'uploads/categories/camera.jpg' },
      },
    },
  })
  @ApiResponse({
    status: 201,
    type: Categories,
    description: 'Category created',
  })
  @UsePipes(new ZodValidationPipe(categorySchema))
  create(@Body(new ZodValidationPipe(categorySchema)) data: CategoryValue) {
    const code = this.categoryService.generateCategoryCode();

    return this.categoryService.createMain({
      title: data.title,
      code,
      mainImage: data.imageKey,
      status: 'active',
    });
  }

  @Get('subCategories')
  @Roles(Role.ADMIN, Role.INSTRUCTOR, Role.MODERATOR, Role.STUDENT)
  @ApiResponse({
    status: 200,
    type: [SubCategory],
    description: 'Get all subcategories',
  })
  async findSubCategoryAll() {
    return await this.categoryService.getSubCategoriesAll();
  }

  @Get()
  @Roles(Role.ADMIN, Role.INSTRUCTOR, Role.MODERATOR, Role.STUDENT)
  @ApiResponse({
    status: 200,
    type: CategoriesResponse,
    description: 'Get paginated categories',
  })
  async findCategoryAll(
    @Query('status') status: ActiveStatus,
    @Query('page', new DefaultValuePipe(1), ParseIntPipe) page: number,
    @Query('limit', new DefaultValuePipe(10), ParseIntPipe) limit: number,
  ) {
    return this.categoryService.getPaginatedCategories(status, { page, limit });
  }

  @Get(':id')
  @Roles(Role.ADMIN, Role.INSTRUCTOR, Role.MODERATOR, Role.STUDENT)
  @ApiParam({ name: 'id', type: String, description: 'Category ID' })
  @ApiResponse({
    status: 200,
    type: Categories,
    description: 'Get category by ID',
  })
  async find(@Param('id') id: string) {
    const cate = await this.categoryService.getCategoryById(id);
    return cate;
  }

  @Get(':id/subCategories')
  @Roles(Role.ADMIN, Role.INSTRUCTOR, Role.MODERATOR, Role.STUDENT)
  @ApiParam({ name: 'id', type: String, description: 'Main Category ID' })
  @ApiResponse({
    status: 200,
    type: SubCategoriesResponse,
    description: 'Get paginated subcategories by main category ID',
  })
  async findSubCategoriesByMainId(
    @Param('id') id: string,
    @Query('page', new DefaultValuePipe(1), ParseIntPipe) page: number,
    @Query('limit', new DefaultValuePipe(5), ParseIntPipe) limit: number,
  ) {
    return this.categoryService.getPaginatedSubCategories(id, { page, limit });
  }

  @Roles(Role.ADMIN)
  @Post(':mainCateId/subCategory')
  @ApiParam({
    name: 'mainCateId',
    type: String,
    description: 'Main Category ID',
  })
  @ApiBody({
    schema: {
      type: 'object',
      required: ['title'],
      properties: {
        title: { type: 'string', example: 'เลนส์ไวด์ (Wide Angle)' },
      },
    },
  })
  @ApiResponse({
    status: 201,
    type: SubCategory,
    description: 'SubCategory created',
  })
  createSub(
    @Param('mainCateId') mainCateId: string,
    @Body(new ZodValidationPipe(subCategoryFormSchema)) data: subCategoryValue,
  ) {
    return this.categoryService.upsertSubCate(data, mainCateId);
  }

  @Roles(Role.ADMIN)
  @Patch(':mainCateId/subCategory/:id')
  @ApiParam({
    name: 'mainCateId',
    type: String,
    description: 'Main Category ID',
  })
  @ApiParam({ name: 'id', type: String, description: 'SubCategory ID' })
  @ApiBody({
    schema: {
      type: 'object',
      required: ['title'],
      properties: {
        title: { type: 'string', example: 'เลนส์ไวด์ (Wide Angle)' },
      },
    },
  })
  @ApiResponse({
    status: 200,
    type: SubCategory,
    description: 'SubCategory updated',
  })
  updateSubCate(
    @Param('id') id: string,
    @Param('mainCateId') mainCateId: string,
    @Body(new ZodValidationPipe(subCategoryFormSchema)) data: subCategoryValue,
  ) {
    return this.categoryService.upsertSubCate(data, mainCateId, id);
  }

  @Roles(Role.ADMIN)
  @Patch(':id')
  @ApiParam({ name: 'id', type: String, description: 'Category ID' })
  @ApiBody({
    schema: {
      type: 'object',
      properties: {
        title: { type: 'string', example: 'กล้องและอุปกรณ์ถ่ายภาพ' },
        imageKey: { type: 'string', example: 'uploads/categories/camera.jpg' },
      },
    },
  })
  @ApiResponse({
    status: 200,
    type: Categories,
    description: 'Category updated',
  })
  update(
    @Param('id') id: string,
    @Body(new ZodValidationPipe(categorySchema)) data: CategoryValue,
  ) {
    return this.categoryService.updateMain(id, {
      title: data.title,
      mainImage: data.imageKey,
    });
  }

  @Roles(Role.ADMIN)
  @Delete(':id')
  @ApiParam({ name: 'id', type: String, description: 'Category ID' })
  @ApiResponse({ status: 200, description: 'Category deleted' })
  delete(@Param('id') id: string) {
    return this.categoryService.deleteCategory(id);
  }

  @Roles(Role.ADMIN)
  @Delete('subCategory/:id')
  @ApiParam({ name: 'id', type: String, description: 'SubCategory ID' })
  @ApiResponse({ status: 200, description: 'SubCategory deleted' })
  async deleteSub(@Param('id') id: string) {
    return this.categoryService.deleteSubCategory(id);
  }

  @Roles(Role.ADMIN)
  @Patch(':id/status')
  @ApiParam({ name: 'id', type: String, description: 'Category ID' })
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
  @ApiResponse({ status: 200, description: 'Category status updated' })
  updateStatus(
    @Param('id') id: string,
    @Body(new ZodValidationPipe(updateStatusSchema))
    data: UpdateStatusSchema,
  ) {
    return this.categoryService.updateMainCateStatus(id, data);
  }
}
