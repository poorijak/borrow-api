import {
  ApiExtraModels,
  ApiProperty,
  ApiPropertyOptional,
  getSchemaPath,
} from '@nestjs/swagger';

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

  @ApiPropertyOptional({ example: true })
  status?: boolean;
}

export class EquipmentSetItemEquipmentEntity {
  @ApiProperty({ example: 'eq-001' })
  id: string;

  @ApiProperty({ example: 'CANON EOS R5' })
  title: string;

  @ApiProperty({ example: 'CMM_image/Camera/Eos_r5.webp' })
  mainImage: string;
}

export class EquipmentSetItemInBagEntity {
  @ApiProperty({ example: 'set-item-001' })
  id: string;

  @ApiProperty({ example: 1 })
  quantity: number;

  @ApiProperty({ type: EquipmentSetItemEquipmentEntity })
  equipment: EquipmentSetItemEquipmentEntity;
}

export class EquipmentSetInBagEntity {
  @ApiProperty({ example: 'set-001' })
  id: string;

  @ApiProperty({ example: 'เซ็ตถ่ายภาพ Portrait มืออาชีพ' })
  title: string;

  @ApiPropertyOptional({
    example: 'ชุดอุปกรณ์ถ่ายภาพบุคคลระดับโปร',
    nullable: true,
  })
  description?: string | null;

  @ApiProperty({ example: 'CMM_image/Set-Bundler/SET_PHOTO_1.webp' })
  mainImage: string;

  @ApiProperty({ type: [EquipmentSetItemInBagEntity] })
  equipmentSetItems: EquipmentSetItemInBagEntity[];
}

export class BagEquipmentSetItemEntity {
  @ApiProperty({ example: 'bag-set-001' })
  id: string;

  @ApiProperty({ example: 1 })
  itemCount: number;

  @ApiProperty({ example: 'bag-001' })
  bagId: string;

  @ApiProperty({ example: 'set-001' })
  equipmentSetId: string;

  @ApiProperty({ example: true })
  isSelected: boolean;

  @ApiProperty({
    example: true,
    description: 'สถานะความพร้อมของเซ็ตอุปกรณ์ในช่วงเวลาที่เลือก',
  })
  isAvailable: boolean;

  @ApiProperty({ example: '2024-01-01' })
  borrowDate: string;

  @ApiProperty({ example: '2024-01-03' })
  returnDate: string;

  @ApiProperty({
    example: 'set',
    enum: ['single', 'set'],
    description: 'ประเภทรายการ',
  })
  type: string;

  @ApiProperty({ example: '2024-01-01T00:00:00.000Z' })
  createdAt: Date;

  @ApiProperty({ type: EquipmentSetInBagEntity })
  equipmentSet: EquipmentSetInBagEntity;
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

  @ApiProperty({ example: '2024-01-01' })
  borrowDate: string;

  @ApiProperty({ example: '2024-01-03' })
  returnDate: string;

  @ApiProperty({
    example: 'single',
    enum: ['single', 'set'],
    description: 'ประเภทรายการ',
  })
  type: string;

  @ApiProperty({ example: '2024-01-01T00:00:00.000Z' })
  createdAt: Date;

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

  @ApiProperty({
    example: 'morning',
    enum: ['morning', 'afternoon', 'full_day'],
  })
  slot: string;

  @ApiProperty({ example: true })
  isSelected: boolean;

  @ApiProperty({ example: false, description: 'สถานะไม่ว่าง/ชนเวลา' })
  status: boolean;

  @ApiProperty({ example: '2024-01-01T00:00:00.000Z' })
  createdAt: Date;

  @ApiProperty({ type: LaboratoryInBagEntity })
  laboratory: LaboratoryInBagEntity;
}

@ApiExtraModels(BagEquipmentItemEntity, BagEquipmentSetItemEntity)
export class BorrowBagEntity {
  @ApiProperty({ example: 'bag-001' })
  id: string;

  @ApiProperty({ example: 2 })
  itemCount: number;

  @ApiProperty({ example: 2 })
  totalQty: number;

  @ApiProperty({ example: '2024-01-01T00:00:00.000Z' })
  createdAt: Date | string;

  @ApiProperty({ example: '2024-01-01T00:00:00.000Z' })
  updatedAt: Date | string;

  @ApiProperty({ example: 'user-001' })
  userId: string;

  @ApiProperty({ example: 1 })
  equipmentCount: number;

  @ApiProperty({
    description:
      'รายการอุปกรณ์ทั้งหมดในกระเป๋า (ทั้งชิ้นเดี่ยวและเซ็ต) เรียงตามเวลา',
    type: 'array',
    items: {
      oneOf: [
        { $ref: getSchemaPath(BagEquipmentItemEntity) },
        { $ref: getSchemaPath(BagEquipmentSetItemEntity) },
      ],
    },
  })
  equipmentEntity: (BagEquipmentItemEntity | BagEquipmentSetItemEntity)[];

  @ApiProperty({ type: [BagLabItemEntity] })
  labItems: BagLabItemEntity[];
}
