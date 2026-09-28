import { ApiProperty } from '@nestjs/swagger';

export class CourseEntity {
  @ApiProperty({ example: 'clx-course-1' })
  id: string;

  @ApiProperty({ example: 'การถ่ายภาพขั้นสูง' })
  label: string;

  @ApiProperty({ example: 'CMM101' })
  code: string;

  @ApiProperty({ example: 'active', enum: ['active', 'inactive'] })
  status: string;

  @ApiProperty({ example: '2024-01-01T00:00:00.000Z' })
  updatedAt: string;
}

export class CourseListEntity extends CourseEntity {
  @ApiProperty({ example: 'CMM101 - การถ่ายภาพขั้นสูง' })
  displayName: string;
}

export class CourseMetaEntity {
  @ApiProperty({ example: 100 })
  totalCount: number;

  @ApiProperty({ example: 1 })
  page: number;

  @ApiProperty({ example: 10 })
  totalPage: number;
}

export class CourseResponse {
  @ApiProperty({ type: [CourseEntity] })
  data: CourseEntity[];

  @ApiProperty({ type: CourseMetaEntity })
  meta: CourseMetaEntity;
}
