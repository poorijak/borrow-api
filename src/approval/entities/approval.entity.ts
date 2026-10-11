import {
  ApiExtraModels,
  ApiProperty,
  ApiPropertyOptional,
  getSchemaPath,
} from '@nestjs/swagger';

export class BorrowRequestApprovalEntity {
  @ApiProperty({ example: 'req-001' })
  id: string;

  @ApiProperty({ example: 'user-001' })
  userId: string;

  @ApiProperty({ example: 'สมศักดิ์ รักเรียน' })
  fullName: string;

  @ApiProperty({ example: '64010123' })
  studentId: string;

  @ApiProperty({ example: '0812345678' })
  phone: string;

  @ApiProperty({ example: 'somsak@example.com' })
  email: string;

  @ApiProperty({ example: 'ปริญญาตรี' })
  educationLevel: string;

  @ApiProperty({ example: 'https://cdn.example.com/cards/card.jpg' })
  idCardImage: string;

  @ApiProperty({ example: 'pending_teacher' })
  status: string;
}

export class SubjectDetailType {
  @ApiProperty({ example: 'CMM101' })
  code: string;

  @ApiProperty({ example: 'การถ่ายภาพขั้นสูง' })
  label: string;
}

export class EquipmentInApprovalEntity {
  @ApiProperty({ example: 'eq-001' })
  id: string;

  @ApiProperty({ example: 'CANON EOS R5' })
  title: string;

  @ApiProperty({ example: 'uploads/equipment/camera.jpg' })
  mainImage: string;

  @ApiPropertyOptional({ example: 10 })
  totalStock?: number;

  @ApiPropertyOptional({ example: 'sub-001' })
  subCategoryId?: string;
}

export class EquipmentSetItemInApprovalEntity {
  @ApiProperty({ example: 1 })
  quantity: number;

  @ApiProperty({ type: EquipmentInApprovalEntity })
  equipment: EquipmentInApprovalEntity;
}

export class EquipmentSetInApprovalEntity {
  @ApiProperty({ example: 'set-001' })
  id: string;

  @ApiProperty({ example: 'เซ็ตกล้อง Cinema' })
  title: string;

  @ApiProperty({ example: 'uploads/sets/set.jpg' })
  mainImage: string;

  @ApiProperty({ type: [EquipmentSetItemInApprovalEntity] })
  equipmentSetItems: EquipmentSetItemInApprovalEntity[];
}

export class ApprovalEquipmentItemEntity {
  @ApiProperty({ example: 'req-item-001' })
  id: string;

  @ApiProperty({ example: 'detail-001' })
  detailId: string;

  @ApiProperty({ example: 'eq-001' })
  equipmentId: string;

  @ApiProperty({ example: 1 })
  quantity: number;

  @ApiProperty({ example: 1 })
  itemCount: number;

  @ApiProperty({ example: '2026-10-11' })
  borrowDate: string;

  @ApiProperty({ example: '2026-10-20' })
  returnDate: string;

  @ApiProperty({ example: true })
  isAvailable: boolean;

  @ApiProperty({ example: 5 })
  availableQty: number;

  @ApiProperty({ example: 'single', enum: ['single', 'set'] })
  type: string;

  @ApiProperty({ type: EquipmentInApprovalEntity })
  equipment: EquipmentInApprovalEntity;
}

export class ApprovalEquipmentSetItemEntity {
  @ApiProperty({ example: 'req-set-001' })
  id: string;

  @ApiProperty({ example: 'detail-001' })
  detailId: string;

  @ApiProperty({ example: 'set-001' })
  equipmentSetId: string;

  @ApiProperty({ example: 1 })
  quantity: number;

  @ApiProperty({ example: 1 })
  itemCount: number;

  @ApiProperty({ example: '2026-10-11' })
  borrowDate: string;

  @ApiProperty({ example: '2026-10-20' })
  returnDate: string;

  @ApiProperty({ example: true })
  isAvailable: boolean;

  @ApiProperty({ example: 'set', enum: ['single', 'set'] })
  type: string;

  @ApiProperty({ type: EquipmentSetInApprovalEntity })
  equipmentSet: EquipmentSetInApprovalEntity;
}

@ApiExtraModels(ApprovalEquipmentItemEntity, ApprovalEquipmentSetItemEntity)
export class EquipmentDetailApprovalEntity {
  @ApiProperty({ example: 'eq-detail-01' })
  id: string;

  @ApiProperty({ type: SubjectDetailType })
  subjectDetail: SubjectDetailType;

  @ApiProperty({ example: 'subj-001' })
  subjectId: string;

  @ApiProperty({ example: 'ใช้ในงานโครงงาน' })
  purpose: string;

  @ApiProperty({ example: 'teacher-001' })
  teacherId: string;

  @ApiProperty({ example: 'สาย HDMI', nullable: true })
  additionalItems: string | null;

  @ApiProperty({ example: 'pending_teacher' })
  status: string;

  @ApiProperty({
    description: 'รายการอุปกรณ์ทั้งหมดรวมทั้งชุดอุปกรณ์',
    type: 'array',
    items: {
      oneOf: [
        { $ref: getSchemaPath(ApprovalEquipmentItemEntity) },
        { $ref: getSchemaPath(ApprovalEquipmentSetItemEntity) },
      ],
    },
  })
  equipmentEntity: (ApprovalEquipmentItemEntity | ApprovalEquipmentSetItemEntity)[];
}

export class LabDetailApprovalEntity {
  @ApiProperty({ example: 'lab-detail-01' })
  id: string;

  @ApiProperty({ type: SubjectDetailType })
  subjectDetail: SubjectDetailType;

  @ApiProperty({ example: 'subj-001' })
  subjectId: string;

  @ApiProperty({ example: 'teacher-001' })
  teacherId: string;

  @ApiProperty({ example: 'บันทึกเสียงรายการ' })
  usageDetails: string;

  @ApiProperty({ example: 'สมชาย, สมหญิง' })
  memberNames: string;

  @ApiProperty({ example: 'pending_teacher' })
  status: string;
}

@ApiExtraModels(
  EquipmentDetailApprovalEntity,
  ApprovalEquipmentItemEntity,
  ApprovalEquipmentSetItemEntity,
)
export class FindRequestApprovalResponseEntity {
  @ApiProperty({ type: BorrowRequestApprovalEntity })
  request: BorrowRequestApprovalEntity;

  @ApiProperty({ type: EquipmentDetailApprovalEntity, nullable: true })
  equipmentDetail: EquipmentDetailApprovalEntity | null;

  @ApiProperty({ type: LabDetailApprovalEntity, nullable: true })
  labDetail: LabDetailApprovalEntity | null;
}
