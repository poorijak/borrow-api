import { ApiProperty } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsDate } from 'class-validator';
import { CustomEquipmentItemDto } from './replace-equipment-item.dto';

export class AddEquipmentItemDto extends CustomEquipmentItemDto {
  @ApiProperty({ description: 'วันที่เริ่มยืม', example: '2026-11-01' })
  @Type(() => Date)
  @IsDate()
  borrowDate!: Date;

  @ApiProperty({ description: 'วันที่คืน', example: '2026-11-03' })
  @Type(() => Date)
  @IsDate()
  returnDate!: Date;
}
