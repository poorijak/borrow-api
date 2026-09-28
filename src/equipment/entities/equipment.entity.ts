import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class EquipmentTagEntity {
  @ApiProperty({ example: 'clx1234...' })
  id: string;

  @ApiProperty({ example: 'TAG-001' })
  tagCode: string;

  @ApiProperty({
    example: 'available',
    enum: ['available', 'borrowed', 'maintenance', 'lost', 'retired'],
  })
  status: string;

  @ApiPropertyOptional({ example: 'clx5678...' })
  equipmentId?: string;
}

export class EquipmentItemEntity {
  @ApiProperty({ example: 'clx1234...' })
  id: string;

  @ApiProperty({ example: 'กล้อง Canon EOS R5' })
  title: string;

  @ApiProperty({ example: 'https://cdn.example.com/image.jpg' })
  mainImage: string;

  @ApiProperty({ example: 'กล้อง Mirrorless คุณภาพสูง', nullable: true })
  description: string | null;

  @ApiProperty({ example: 'active', enum: ['active', 'inactive'] })
  status: string;

  @ApiProperty({ example: 10 })
  totalStock: number;

  @ApiProperty({ example: 3 })
  borrowedQty: number;

  @ApiProperty({ example: 7 })
  availableQty: number;

  @ApiPropertyOptional({ example: true })
  isAvailable?: boolean;

  @ApiProperty({ example: '2024-01-01T00:00:00.000Z' })
  updatedAt: string;

  @ApiProperty({ example: { id: 'clx...', title: 'กล้อง' } })
  subCategory: { id: string; title: string };

  @ApiProperty({ example: { id: 'clx...', title: 'อุปกรณ์ถ่ายภาพ' } })
  mainCategory: { id: string; title: string };

  @ApiPropertyOptional({ type: [EquipmentTagEntity] })
  equipmentTags?: EquipmentTagEntity[];
}

export class EquipmentMetaEntity {
  @ApiProperty({ example: 100 })
  totalCount: number;

  @ApiProperty({ example: 1 })
  page: number;

  @ApiProperty({ example: 10 })
  totalPage: number;
}

export class EquipmentEntity {
  @ApiProperty({ type: [EquipmentItemEntity] })
  data: EquipmentItemEntity[];

  @ApiProperty({ type: EquipmentMetaEntity })
  meta: EquipmentMetaEntity;
}
