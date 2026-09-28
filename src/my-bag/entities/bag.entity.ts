import { ApiProperty } from '@nestjs/swagger';

export class EquipmentInBagEntity {
  @ApiProperty({ example: 'eq-001' })
  id: string;

  @ApiProperty({ example: 'https://cdn.example.com/cam.jpg' })
  mainImage: string;

  @ApiProperty({ example: 'กล้อง Sony A7IV' })
  title: string;

  @ApiProperty({ example: 10 })
  totalStock: number;

  @ApiProperty({ example: 'sub-001' })
  subCategoryId: string;
}

export class LaboratoryInBagEntity {
  @ApiProperty({ example: 'lab-001' })
  id: string;

  @ApiProperty({ example: 'ห้องตัดต่อ 1' })
  name: string;

  @ApiProperty({ example: 'LAB-401' })
  labCode: string;

  @ApiProperty({ example: 'https://cdn.example.com/lab.jpg' })
  image: string;

  @ApiProperty({ example: true })
  status: boolean;
}

export class BagEquipmentItemEntity {
  @ApiProperty({ example: 'item-001' })
  id: string;

  @ApiProperty({ example: 1 })
  itemCount: number;

  @ApiProperty({ example: 'bag-001' })
  bagId: string;

  @ApiProperty({ example: 'eq-001' })
  equipmentId: string;

  @ApiProperty({ example: true })
  isSelected: boolean;

  @ApiProperty({ example: '2024-01-01T00:00:00.000Z' })
  borrowDate: string;

  @ApiProperty({ example: '2024-01-03T00:00:00.000Z' })
  returnDate: string;

  @ApiProperty({ type: EquipmentInBagEntity })
  equipment: EquipmentInBagEntity;
}

export class BagLabItemEntity {
  @ApiProperty({ example: 'item-002' })
  id: string;

  @ApiProperty({ example: 'bag-001' })
  bagId: string;

  @ApiProperty({ example: 'lab-001' })
  labId: string;

  @ApiProperty({ example: '2024-01-01' })
  date: string;

  @ApiProperty({ example: 'morning', enum: ['morning', 'afternoon'] })
  slot: string;

  @ApiProperty({ example: true })
  isSelected: boolean;

  @ApiProperty({ type: LaboratoryInBagEntity })
  laboratory: LaboratoryInBagEntity;
}

export class BorrowBagEntity {
  @ApiProperty({ example: 'bag-001' })
  id: string;

  @ApiProperty({ example: 2 })
  itemCount: number;

  @ApiProperty({ example: 2 })
  totalQty: number;

  @ApiProperty({ example: '2024-01-01T00:00:00.000Z' })
  createdAt: string;

  @ApiProperty({ example: '2024-01-01T00:00:00.000Z' })
  updatedAt: string;

  @ApiProperty({ example: 'user-001' })
  userId: string;

  @ApiProperty({ example: 1 })
  equipmentCount: number;

  @ApiProperty({ type: [BagEquipmentItemEntity] })
  equipmentItems: BagEquipmentItemEntity[];

  @ApiProperty({ type: [BagLabItemEntity] })
  labItems: BagLabItemEntity[];
}
