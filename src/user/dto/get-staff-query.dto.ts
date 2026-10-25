import { PickType } from '@nestjs/mapped-types';
import { Prisma } from '@prisma/client';
import { type Role } from '@/types';
import { Transform } from 'class-transformer';
import { IsArray, IsIn, IsOptional } from 'class-validator';

import { BaseUserQueryDto } from './base-user-query.dto';

export class GetStaffQueryDto extends PickType(BaseUserQueryDto, [
  'search',
  'createdAt',
  'page',
  'limit',
] as const) {
  @IsOptional()
  @Transform(({ value }: { value: string | string[] | undefined }) => {
    const roles = Array.isArray(value)
      ? value
      : typeof value === 'string'
        ? value.split(',')
        : [];

    return roles.map((role) => role.trim());
  })
  @IsArray()
  role?: Role[];

  @IsOptional()
  @IsIn(['asc', 'desc'])
  updatedAt?: Prisma.SortOrder;
}
