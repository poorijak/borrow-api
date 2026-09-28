import { EquipmentItemEntity } from '@/equipment/entities/equipment.entity';
import { ApiProperty } from '@nestjs/swagger';

export class SubCategory {
  @ApiProperty({ example: 'xlc4242' })
  id: string;

  @ApiProperty({ example: 'กล่องถ่ายภาพ' })
  title: string;

  @ApiProperty({ example: '2024-01-01T00:00:00.000Z' })
  updatedAt: string;

  @ApiProperty({ example: 1 })
  equipmentCount: number;
}

export class Categories extends SubCategory {
  @ApiProperty({ example: 'active', enum: ['active', 'inactive'] })
  status: string;

  @ApiProperty({ example: 'https://cdn.example.com/image.jpg' })
  mainImage: string;
}

export class SubCategoryWithEquipment extends SubCategory {
  @ApiProperty({ example: 'active', enum: ['active', 'inactive'] })
  status: string;

  @ApiProperty({ type: [EquipmentItemEntity] })
  equipments: EquipmentItemEntity[];
}

export class CategoryMeta {
  @ApiProperty({ example: 100 })
  totalCount: number;

  @ApiProperty({ example: 1 })
  page: number;

  @ApiProperty({ example: 10 })
  totalPage: number;
}

export class CategoryDetail {
  id: string;
  title: string;

  @ApiProperty({
    example: 'https://cdn.example.com/banner.jpg',
    nullable: true,
  })
  mainImage: string | null;

  @ApiProperty({ type: [SubCategoryWithEquipment] })
  equipmentSubCategories: SubCategoryWithEquipment[];
}

export class CategoryDetailResponse {
  @ApiProperty({ type: CategoryDetail, nullable: true })
  category: CategoryDetail | null;
}

export class SubCategoriesResponse {
  @ApiProperty({ type: [SubCategory] })
  data: SubCategory[];

  @ApiProperty({ type: CategoryMeta })
  meta: CategoryMeta;
}

export class CategoriesResponse {
  @ApiProperty({ type: [Categories] })
  data: Categories[];

  @ApiProperty({ type: CategoryMeta })
  meta: CategoryMeta;
}
