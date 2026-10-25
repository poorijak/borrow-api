import { IsIn, IsOptional } from 'class-validator';

import { BaseUserQueryDto } from './base-user-query.dto';
import type { Prisma } from '@prisma/client';

export class GetStudentQueryDto extends BaseUserQueryDto {
  @IsOptional()
  @IsIn(['asc', 'desc'])
  overDue?: Prisma.SortOrder;

  @IsOptional()
  @IsIn(['asc', 'desc'])
  borrowed?: Prisma.SortOrder;
}
