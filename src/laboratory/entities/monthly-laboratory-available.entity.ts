import { ApiProperty } from '@nestjs/swagger';
import { TimeSlot } from '@prisma/client';

export class LaboratoryDayAvailabilityEntity {
  @ApiProperty({ example: '2026-11-01', format: 'date' })
  date: string;

  @ApiProperty({ enum: TimeSlot, isArray: true, example: ['afternoon'] })
  availableSlots: TimeSlot[];

  @ApiProperty({ example: 1, minimum: 0, maximum: 2 })
  availableQty: number;
}

export class MonthlyLaboratoryAvailabilityEntity {
  @ApiProperty({ format: 'uuid' })
  laboratoryId: string;

  @ApiProperty({ example: '2026-11' })
  month: string;

  @ApiProperty({ type: [LaboratoryDayAvailabilityEntity] })
  days: LaboratoryDayAvailabilityEntity[];
}
