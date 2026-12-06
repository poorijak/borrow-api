import { EquipmentItem } from './equipment';
import { Laboratory } from './laboratory';
import { LaboratorySortType } from './params';

// จัดกลุ่ม Enum ให้ตรงกับ Schema จริง (แก้จาก userd เป็น used)
export const LabStatus = {
  PENDING_TEACHER: 'pending_teacher',
  PENDING_STAFF: 'pending_staff',
  APPROVED: 'approved',
  REJECTED: 'rejected',
  USED: 'used', //
  COMPLETED: 'completed',
  NO_SHOW: 'no_show',
  EXPIRED: 'expired',
} as const;

export const ReqStatus = {
  PENDING_TEACHER: 'pending_teacher',
  PENDING_STAFF: 'pending_staff',
  APPROVED: 'approved',
  IN_PROGRESS: 'in_progress',
  COMPLETED: 'completed',
  REJECTED: 'rejected',
  PARTIALLY_APPROVED: 'partially_approved',
  CANCELED: 'canceled',
  EXPIRED: 'expired',
} as const;

export const EqStatus = {
  PENDING_TEACHER: 'pending_teacher',
  PENDING_STAFF: 'pending_staff',
  APPROVED: 'approved',
  REJECTED: 'rejected',
  EXPIRED: 'expired',
  PICKED_UP: 'picked_up',
  OVERDUE: 'overDue',
  RETURNED: 'returned',
} as const;

export type RequestStatus = (typeof ReqStatus)[keyof typeof ReqStatus];
export type LabStatus = (typeof LabStatus)[keyof typeof LabStatus];
export type EquipmentStatus = (typeof EqStatus)[keyof typeof EqStatus];

export interface borrowRequest {
  id: string;
  userId: string;
  fullName: string;
  studentId: string;
  phone: string;
  email: string;
  educationLevel: string;
  idCardImage: string;
  status: RequestStatus;
  equipmentDetail: equipmentItemDetail | null;
  labBookingDetails: LabBookingDetail | null;
}

export interface equipmentItemDetail {
  id: string;
  status: EquipmentStatus;
  subjectId: string;
  teacherId: string;
  purpose: string;
  additionalItems: string | null;
  actualReturnDate?: string | Date | null;
  teacherApprovedAt?: string | Date | null;
  teacherRejectedAt?: string | Date | null;
  staffId?: string | null;
  staffApprovedAt?: string | Date | null;
  staffRejectedAt?: string | Date | null;
  rejectReason?: string | null;
  equipmentRequestItems: EquipmentRequestItem[];
}

export interface EquipmentRequestItem {
  id: string;
  quantity: number;
  equipmentId: string; // เพิ่มฟิลด์ ID
  equipment: EquipmentItem; // ข้อมูลอุปกรณ์สำหรับแสดงผลใน PDF
  borrowDate?: Date;
  returnDate?: Date;
}

export interface LabBookingDetail {
  id: string;
  status: LabStatus;
  subjectId: string; // ใช้ s ตัวเล็ก
  teacherId: string;
  usageDetails: string;
  memberNames: string;
  teacherApprovedAt?: string | Date | null;
  teacherRejectedAt?: string | Date | null;
  staffId?: string | null;
  staffApprovedAt?: string | Date | null;
  staffRejectedAt?: string | Date | null;
  rejectReason?: string | null;
  labBookings: LabBooking[]; // ต้องเป็น Array ตาม Schema (1:N)
}

export interface LabBooking {
  id: string;
  laboratoryId: string;
  detailId: string;
  bookingDate: string | Date;
  slot: LaboratorySortType; // 'morning' | 'afternoon'
  status: LabStatus;
  expiresAt: string | Date;

  laboratory?: Laboratory; // สำหรับดึงชื่อห้องแล็บ
}
