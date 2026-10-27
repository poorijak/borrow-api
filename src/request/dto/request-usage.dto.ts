import { ApiProperty } from '@nestjs/swagger';
import { IsIn } from 'class-validator';

export class RequestUsageDto {
  @ApiProperty({
    enum: ['equipment', 'laboratory', 'lab'],
    example: 'equipment',
    description: 'เลือกประเภทที่จะรับไปใช้หรือบันทึกคืน/ใช้เสร็จ',
  })
  @IsIn(['equipment', 'laboratory', 'lab'])
  type!: 'equipment' | 'laboratory' | 'lab';

  @ApiProperty({
    enum: ['start', 'complete'],
    example: 'start',
    description:
      'start = รับอุปกรณ์/เริ่มใช้ห้อง, complete = คืนอุปกรณ์/ใช้ห้องเสร็จ',
  })
  @IsIn(['start', 'complete'])
  action!: 'start' | 'complete';
}
