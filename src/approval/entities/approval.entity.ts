import { ApiProperty } from '@nestjs/swagger';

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

  @ApiProperty({ example: 'สาย HDMI' })
  additionalItems: string;

  @ApiProperty({ example: '2024-01-01' })
  borrowDate: string;

  @ApiProperty({ example: '2024-01-03' })
  returnDate: string;

  @ApiProperty({ example: 'pending_teacher' })
  status: string;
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

export class FindRequestApprovalResponseEntity {
  @ApiProperty({ type: BorrowRequestApprovalEntity })
  request: BorrowRequestApprovalEntity;

  @ApiProperty({ type: EquipmentDetailApprovalEntity, nullable: true })
  equipmentDetail: EquipmentDetailApprovalEntity | null;

  @ApiProperty({ type: LabDetailApprovalEntity, nullable: true })
  labDetail: LabDetailApprovalEntity | null;
}
