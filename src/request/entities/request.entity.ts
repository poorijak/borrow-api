import { ApiProperty, OmitType } from '@nestjs/swagger';
import { EquipmentStatus, LabStatus, RequestStatus } from '@prisma/client';

export class SubjectInfo {
  @ApiProperty({ example: 'subj-01' })
  subjectId: string;

  @ApiProperty({ example: 'CMM101' })
  sujectCode: string;
}

export class TeacherInfo {
  @ApiProperty({ example: 'teacher-01' })
  teacherId: string;

  @ApiProperty({ example: 'อาจารย์สมหมาย' })
  teacherName: string;
}

export class BorrowRequestTableItemEntity {
  @ApiProperty({ example: false })
  isRead: boolean;

  @ApiProperty({ example: 'CMM-4394590' })
  requestCode: string;

  @ApiProperty({ example: 'student@example.com' })
  email: string;

  @ApiProperty({ example: '0812345678' })
  phone: string;

  @ApiProperty({ example: '2026-10-21T00:00:00.000Z' })
  updatedAt: string;

  @ApiProperty({ example: 1792540800000 })
  createdAtTimestamp: number;

  @ApiProperty({ example: 'req-001' })
  id: string;

  @ApiProperty({ example: 'pending_teacher' })
  status: string;

  @ApiProperty({
    example: 'ยืมอุปกรณ์',
    enum: ['ยืมอุปกรณ์ , จองห้อง', 'ยืมอุปกรณ์', 'จองห้อง', 'ไม่ระบุ'],
  })
  requestType: string;

  @ApiProperty({ example: 'สมศักดิ์ รักเรียน' })
  borrower: string;

  @ApiProperty({ example: '2024-01-01T00:00:00.000Z' })
  createdAt: string;

  @ApiProperty({ type: () => PaginatedEquipmentDetailEntity, nullable: true })
  equipmentDetail: PaginatedEquipmentDetailEntity | null;

  @ApiProperty({ type: () => PaginatedLabDetailEntity, nullable: true })
  labDetail: PaginatedLabDetailEntity | null;
}

export class RequestMetaEntity {
  @ApiProperty({ example: 100 })
  totalCount: number;

  @ApiProperty({ example: 1 })
  page: number;

  @ApiProperty({ example: 10 })
  totalPage: number;
}

export class BorrowRequestResponse {
  @ApiProperty({ type: [BorrowRequestTableItemEntity] })
  data: BorrowRequestTableItemEntity[];

  @ApiProperty({ type: RequestMetaEntity })
  meta: RequestMetaEntity;
}

export class RequestDetailBaseEntity {
  @ApiProperty({ type: String, format: 'date-time' })
  createdAt: Date;

  @ApiProperty({ type: String, format: 'date-time' })
  updatedAt: Date;

  @ApiProperty({ type: String, format: 'uuid' })
  id: string;
  @ApiProperty({ type: String, format: 'uuid' })
  requestId: string;
  @ApiProperty({ type: String, format: 'uuid' })
  subjectId: string;
  @ApiProperty({ type: String, format: 'uuid' })
  teacherId: string;
  @ApiProperty({ type: String, format: 'date-time', nullable: true })
  teacherApprovedAt: Date | null;
  @ApiProperty({ type: String, format: 'date-time', nullable: true })
  teacherRejectedAt: Date | null;
  @ApiProperty({ type: String, format: 'date-time', nullable: true })
  staffApprovedAt: Date | null;
  @ApiProperty({ type: String, format: 'date-time', nullable: true })
  staffRejectedAt: Date | null;
  @ApiProperty({ type: String, nullable: true })
  staffId: string | null;
  @ApiProperty({ type: String, nullable: true })
  rejectReason: string | null;
}

export class RequestEquipmentDetailEntity extends RequestDetailBaseEntity {
  @ApiProperty({ enum: EquipmentStatus, enumName: 'EquipmentStatus' })
  status: EquipmentStatus;
  @ApiProperty({ example: 'ใช้ถ่ายทำโปรเจกต์' })
  purpose: string;
  @ApiProperty({ type: String, nullable: true })
  additionalItems: string | null;
}

export class RequestLabBookingDetailEntity extends RequestDetailBaseEntity {
  @ApiProperty({ enum: LabStatus, enumName: 'LabStatus' })
  status: LabStatus;
  @ApiProperty({ example: 'ใช้ทำงานกลุ่ม' })
  usageDetails: string;
  @ApiProperty({ example: 'สมชาย, สมศรี' })
  memberNames: string;
}

export class RequestListItemEntity {
  @ApiProperty({ example: false })
  isRead: boolean;

  @ApiProperty({ type: String, format: 'uuid' })
  id: string;
  @ApiProperty({ type: String, format: 'uuid' })
  userId: string;
  @ApiProperty({ example: 'CMM-4394590' })
  requestCode: string;
  @ApiProperty({ example: 'สมชาย ใจดี' })
  fullName: string;
  @ApiProperty({ example: '66080500229' })
  studentId: string;
  @ApiProperty({ example: '0812345678' })
  phone: string;
  @ApiProperty({ example: 'student@example.com' })
  email: string;
  @ApiProperty({ example: 'ปริญญาตรี' })
  educationLevel: string;
  @ApiProperty({ example: 'student-cards/card.webp' })
  idCardImage: string;
  @ApiProperty({ enum: RequestStatus, enumName: 'RequestStatus' })
  status: RequestStatus;
  @ApiProperty({ type: String, format: 'date-time' })
  createdAt: Date;
  @ApiProperty({ type: String, format: 'date-time' })
  updatedAt: Date;
  @ApiProperty({ type: () => RequestEquipmentDetailEntity, nullable: true })
  equipmentDetail: RequestEquipmentDetailEntity | null;
  @ApiProperty({ type: () => RequestLabBookingDetailEntity, nullable: true })
  labBookingDetails: RequestLabBookingDetailEntity | null;
}

export class RequestListResponse {
  @ApiProperty({ type: () => [RequestListItemEntity] })
  request: RequestListItemEntity[];
}

export class PaginatedEquipmentDetailEntity extends OmitType(
  RequestEquipmentDetailEntity,
  ['createdAt', 'updatedAt'] as const,
) {
  @ApiProperty({
    type: String,
    description: 'วันที่สร้าง จัดรูปแบบด้วย formatDateToDDMMYY',
  })
  createdAt: string;

  @ApiProperty({
    type: String,
    description: 'วันที่แก้ไข จัดรูปแบบด้วย formatDateToDDMMYY',
  })
  updatedAt: string;

  @ApiProperty({ type: () => SubjectInfo })
  subject: SubjectInfo;

  @ApiProperty({ type: () => TeacherInfo })
  teacher: TeacherInfo;
}

export class PaginatedLabDetailEntity extends OmitType(
  RequestLabBookingDetailEntity,
  ['createdAt', 'updatedAt'] as const,
) {
  @ApiProperty({
    type: String,
    description: 'วันที่สร้าง จัดรูปแบบด้วย formatDateToDDMMYY',
  })
  createdAt: string;

  @ApiProperty({
    type: String,
    description: 'วันที่แก้ไข จัดรูปแบบด้วย formatDateToDDMMYY',
  })
  updatedAt: string;

  @ApiProperty({ type: () => SubjectInfo })
  subject: SubjectInfo;

  @ApiProperty({ type: () => TeacherInfo })
  teacher: TeacherInfo;
}
