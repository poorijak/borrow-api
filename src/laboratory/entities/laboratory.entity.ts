import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class LaboratoryBaseEntity {
  @ApiProperty({ example: 'clx-lab-1' })
  id: string;

  @ApiProperty({ example: 'ห้องตัดต่อวิดีโอ 1' })
  name: string;

  @ApiProperty({ example: 'LAB-401' })
  labCode: string;

  @ApiProperty({ example: 'https://cdn.example.com/labs/lab401.jpg' })
  image: string;

  @ApiProperty({ example: 'active', enum: ['active', 'inactive'] })
  status: string;
}

export class LaboratoryEntity extends LaboratoryBaseEntity {
  @ApiPropertyOptional({ example: true })
  isAvailable?: boolean;
}

export class LaboratoryAdminEntity extends LaboratoryBaseEntity {
  @ApiProperty({ example: '2024-01-01T00:00:00.000Z' })
  updatedAt: string;

  @ApiProperty({ example: 12 })
  totalBorrowed: number;
}

export class LaboratoryMetaEntity {
  @ApiProperty({ example: 50 })
  totalCount: number;

  @ApiProperty({ example: 1 })
  page: number;

  @ApiProperty({ example: 5 })
  totalPage: number;
}

export class LaboratoryResponse {
  @ApiProperty({ type: [LaboratoryAdminEntity] })
  data: LaboratoryAdminEntity[];

  @ApiProperty({ type: LaboratoryMetaEntity })
  meta: LaboratoryMetaEntity;
}
