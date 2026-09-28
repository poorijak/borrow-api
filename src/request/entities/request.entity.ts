import { ApiProperty } from '@nestjs/swagger';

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
  @ApiProperty({ example: 'req-001' })
  id: string;

  @ApiProperty({ example: 'pending_teacher' })
  status: string;

  @ApiProperty({ example: 'equipment', enum: ['equipment', 'lab'] })
  requestType: string;

  @ApiProperty({ example: 'สมศักดิ์ รักเรียน' })
  borrower: string;

  @ApiProperty({ example: '2024-01-01T00:00:00.000Z' })
  createdAt: string;

  @ApiProperty({ type: SubjectInfo })
  subject: SubjectInfo;

  @ApiProperty({ type: TeacherInfo })
  teacher: TeacherInfo;

  @ApiProperty({ example: 'ใช้ถ่ายทำโปรเจกต์จบ' })
  purpose: string;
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
