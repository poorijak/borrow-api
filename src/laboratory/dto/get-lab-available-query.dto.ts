import { TimeSlot } from '@prisma/client';
import { Type } from 'class-transformer';
import { IsDate, IsIn } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

export class GetLabAvailableQueryDto {
  @ApiProperty({ example: 'morning', enum: ['morning', 'afternoon'] })
  @IsIn(['morning', 'afternoon'])
  slot: TimeSlot;

  @ApiProperty({ example: '2024-01-01', description: 'วันที่ใช้' })
  @Type(() => Date)
  @IsDate()
  bookingDate!: Date;
}
