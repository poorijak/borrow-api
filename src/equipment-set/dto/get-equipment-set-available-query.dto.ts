import { ApiProperty } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsDate } from 'class-validator';

export class GetEquipmentSetAvailableQuery {
  @ApiProperty({ example: '2024-07-03', description: 'วันที่เริ่มยืม' })
  @Type(() => Date)
  @IsDate()
  bookingDate!: Date;

  @ApiProperty({ example: '2024-07-03', description: 'วันที่เริ่มยืม' })
  @Type(() => Date)
  @IsDate()
  returnDate!: Date;
}
