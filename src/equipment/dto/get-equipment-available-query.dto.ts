import { Type } from 'class-transformer';
import { IsDate } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

export class GetEquipmentAvailableQuery {
  @ApiProperty({ example: '2024-01-01', description: 'วันที่เริ่มยืม' })
  @Type(() => Date)
  @IsDate()
  bookingDate!: Date;

  @ApiProperty({ example: '2024-01-03', description: 'วันที่คืน' })
  @Type(() => Date)
  @IsDate()
  returnDate!: Date;
}
