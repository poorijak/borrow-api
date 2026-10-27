import { ApiProperty } from '@nestjs/swagger';
import { IsInt, IsUUID, Min } from 'class-validator';

export class ReplaceEquipmentItemDto {
  @ApiProperty({
    description: 'รหัสอุปกรณ์ที่จะใช้แทนรายการเดิม',
    format: 'uuid',
  })
  @IsUUID()
  equipmentId!: string;

  @ApiProperty({
    description: 'จำนวนอุปกรณ์ใหม่ที่ต้องการ',
    minimum: 1,
    example: 1,
  })
  @IsInt()
  @Min(1)
  quantity!: number;
}
