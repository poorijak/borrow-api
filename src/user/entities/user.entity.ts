import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class BaseUserEntity {
  @ApiProperty({ example: 'user-001' })
  id: string;

  @ApiProperty({ example: 'สมหมาย มุ่งมั่น' })
  name: string;

  @ApiProperty({ example: 'sommai@example.com' })
  email: string;

  @ApiProperty({ example: 'https://cdn.example.com/avatar.jpg' })
  profileImage: string;

  @ApiProperty({ example: '2024-01-01T00:00:00.000Z' })
  createdAt: string;

  @ApiProperty({
    example: 'student',
    enum: ['administrater', 'moderater', 'student', 'instructor'],
  })
  role: string;
}

export class UserEntity extends BaseUserEntity {
  @ApiProperty({ example: 0 })
  overDueQTY: number;

  @ApiProperty({ example: 2 })
  borrowedQTY: number;
}

export class StaffEntity extends BaseUserEntity {
  @ApiPropertyOptional({ example: '2024-01-01T00:00:00.000Z' })
  updatedAt?: string;
}

export class UserMetaEntity {
  @ApiProperty({ example: 100 })
  totalCount: number;

  @ApiProperty({ example: 1 })
  page: number;

  @ApiProperty({ example: 10 })
  totalPage: number;
}

export class UserResponse {
  @ApiProperty({ type: [UserEntity] })
  data: UserEntity[];

  meta: UserMetaEntity;
}

export class StaffResponse {
  @ApiProperty({ type: [StaffEntity] })
  data: StaffEntity[];

  @ApiProperty({ type: UserMetaEntity })
  meta: UserMetaEntity;
}

export class UserProfileEntity {
  @ApiProperty({ example: 'uuid' })
  id: string;

  @ApiProperty({ example: 'uuid' })
  userId: string;

  @ApiPropertyOptional({ example: 'สมชาย ใจดี' })
  fullName?: string | null;

  @ApiPropertyOptional({ example: '66080xxx' })
  studentId?: string | null;

  @ApiPropertyOptional({ example: '081-xxx-xxxx' })
  phone?: string | null;

  @ApiPropertyOptional({ example: 'example@mail.kmutt.ac.th' })
  email?: string | null;

  @ApiPropertyOptional({ example: 'ปริญญาตรี ชั้นปีที่ 1' })
  educationLevel?: string | null;

  @ApiPropertyOptional({ example: 'uploads/id-card/image.jpg' })
  idCardImage?: string | null;

  @ApiProperty({ example: '2024-01-01T00:00:00.000Z' })
  createdAt: string;

  @ApiProperty({ example: '2024-01-01T00:00:00.000Z' })
  updatedAt: string;
}
