import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class EquipmentCategoryMeta {
  @ApiProperty({ example: 'cat-01' })
  id: string;

  @ApiProperty({ example: 'กล้องและอุปกรณ์ถ่ายภาพ' })
  title: string;
}

export class EquipmentInSetItemEntity {
  @ApiProperty({ example: 'eq-001' })
  id: string;

  @ApiProperty({ example: 'กล้อง Sony A7IV' })
  title: string;

  @ApiProperty({ example: 'https://cdn.example.com/sony.jpg' })
  mainImage: string;

  @ApiProperty({ example: 'กล้อง Full Frame คุณภาพสูง', nullable: true })
  description: string | null;

  @ApiProperty({ example: 'active', enum: ['active', 'inactive'] })
  status: string;

  @ApiProperty({ type: EquipmentCategoryMeta })
  subCategory: EquipmentCategoryMeta;

  @ApiProperty({ type: EquipmentCategoryMeta })
  mainCategory: EquipmentCategoryMeta;
}

export class EquipmentSetItemDetailEntity {
  @ApiProperty({ example: 'item-001' })
  id: string;

  @ApiProperty({ example: 'set-001' })
  setId: string;

  @ApiProperty({ example: 'eq-001' })
  equipmentId: string;

  @ApiProperty({ example: 2 })
  quantity: number;

  @ApiProperty({ type: EquipmentInSetItemEntity })
  equipment: EquipmentInSetItemEntity;
}

export class EquipmentSetEntity {
  @ApiProperty({ example: 'set-001' })
  id: string;

  @ApiProperty({ example: 'เซ็ตถ่ายภาพสตูดิโอ A' })
  title: string;

  @ApiProperty({ example: 'ชุดอุปกรณ์ไฟและกล้องครบเซ็ต', nullable: true })
  description: string | null;

  @ApiProperty({ example: 'https://cdn.example.com/set-a.jpg' })
  mainImage: string;

  @ApiProperty({ example: 'active', enum: ['active', 'inactive'] })
  status: string;

  @ApiProperty({ example: '2024-01-01T00:00:00.000Z' })
  createdAt: string;

  @ApiProperty({ example: '2024-01-01T00:00:00.000Z' })
  updatedAt: string;

  @ApiProperty({ type: [EquipmentSetItemDetailEntity] })
  equipmentSetItems: EquipmentSetItemDetailEntity[];

  @ApiPropertyOptional({ example: 5 })
  totalQuantity?: number;
}

export class EquipmentSetMetaEntity {
  @ApiProperty({ example: 20 })
  totalCount: number;

  @ApiProperty({ example: 1 })
  page: number;

  @ApiProperty({ example: 2 })
  totalPage: number;
}

export class EquipmentSetResponseEntity {
  @ApiProperty({ type: [EquipmentSetEntity] })
  data: EquipmentSetEntity[];

  @ApiProperty({ type: EquipmentSetMetaEntity })
  meta: EquipmentSetMetaEntity;
}

export class EquipmentAvailableItemEntity {
  @ApiProperty({ example: 'eq-001' })
  id: string;

  @ApiProperty({ example: 'กล้อง Sony A7IV' })
  title: string;

  @ApiProperty({ example: 'https://cdn.example.com/sony.jpg' })
  mainImage: string;

  @ApiProperty({ example: 'active', enum: ['active', 'inactive'] })
  status: string;
}

export class EquipmentSetItemAvailableEntity {
  @ApiProperty({ example: 'eq-001' })
  equipmentId: string;

  @ApiProperty({ example: 2, description: 'จำนวนที่ต้องการ' })
  quantity: number;

  @ApiProperty({ example: 1, description: 'จำนวนที่ว่างในช่วงวันนั้น' })
  availableQty: number;

  @ApiProperty({ example: false, description: 'availableQty >= quantity' })
  isItemAvailable: boolean;

  @ApiProperty({ type: EquipmentAvailableItemEntity })
  equipment: EquipmentAvailableItemEntity;
}

export class EquipmentSetAvailableEntity {
  @ApiProperty({ example: 'set-001' })
  id: string;

  @ApiProperty({ example: 'เซ็ตถ่ายภาพสตูดิโอ A' })
  title: string;

  @ApiProperty({ example: 'ชุดอุปกรณ์ไฟและกล้องครบเซ็ต', nullable: true })
  description: string | null;

  @ApiProperty({ example: 'https://cdn.example.com/set-a.jpg' })
  mainImage: string;

  @ApiProperty({ example: 'active', enum: ['active', 'inactive'] })
  status: string;

  @ApiProperty({
    example: true,
    description: 'true เมื่อทุก item ใน set มีของพอ',
  })
  isAvailable: boolean;

  @ApiProperty({ type: [EquipmentSetItemAvailableEntity] })
  equipmentSetItems: EquipmentSetItemAvailableEntity[];
}
