import { ApiProperty } from '@nestjs/swagger';

export class EquipmentRequestItemDto {
  @ApiProperty({ example: 'req-item-1' })
  id: string;

  @ApiProperty({ example: 2 })
  quantity: number;

  @ApiProperty({ example: 'eq-001' })
  equipmentId: string;

  @ApiProperty({ example: '2026-10-11T00:00:00.000Z' })
  borrowDate: Date;

  @ApiProperty({ example: '2026-10-14T00:00:00.000Z' })
  returnDate: Date;
}

export class EquipmentItemDetailEntity {
  @ApiProperty({ example: 'eq-detail-1' })
  id: string;

  @ApiProperty({ example: 'pending_teacher' })
  status: string;

  @ApiProperty({ example: 'subj-001' })
  subjectId: string;

  @ApiProperty({ example: 'teacher-001' })
  teacherId: string;

  @ApiProperty({ example: 'เพื่อใช้ในวิชาโครงงาน' })
  purpose: string;

  @ApiProperty({ example: 'สายต่อพ่วง HDMI', nullable: true })
  additionalItems: string | null;

  @ApiProperty({ type: [EquipmentRequestItemDto] })
  equipmentRequestItems: EquipmentRequestItemDto[];
}

export class LabBookingEntity {
  @ApiProperty({ example: 'booking-01' })
  id: string;

  @ApiProperty({ example: 'lab-001' })
  laboratoryId: string;

  @ApiProperty({ example: '2024-01-01' })
  bookingDate: string;

  @ApiProperty({ example: 'morning', enum: ['morning', 'afternoon'] })
  slot: string;

  @ApiProperty({ example: 'pending_teacher' })
  status: string;
}

export class LabBookingDetailEntity {
  @ApiProperty({ example: 'lab-detail-1' })
  id: string;

  @ApiProperty({ example: 'pending_teacher' })
  status: string;

  @ApiProperty({ example: 'subj-001' })
  subjectId: string;

  @ApiProperty({ example: 'teacher-001' })
  teacherId: string;

  @ApiProperty({ example: 'ใช้บันทึกเสียงรายการ' })
  usageDetails: string;

  @ApiProperty({ example: 'สมชาย, สมหญิง' })
  memberNames: string;

  @ApiProperty({ type: [LabBookingEntity] })
  labBookings: LabBookingEntity[];
}

export class BorrowRequestEntity {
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

  @ApiProperty({ type: EquipmentItemDetailEntity, nullable: true })
  equipmentDetail: EquipmentItemDetailEntity | null;

  @ApiProperty({ type: LabBookingDetailEntity, nullable: true })
  labBookingDetails: LabBookingDetailEntity | null;
}
