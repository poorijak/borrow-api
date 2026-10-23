import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsIn, IsNotEmpty, IsString, ValidateIf } from 'class-validator';

export class ApproveRequestDto {
  @ApiProperty({ enum: ['approved', 'rejected'], example: 'approved' })
  @IsIn(['approved', 'rejected'], {
    message: 'สถานะต้องเป็น approved หรือ rejected เท่านั้น',
  })
  status: 'approved' | 'rejected';

  @ApiProperty({
    enum: ['equipment', 'laboratory', 'lab'],
    example: 'equipment',
    description: 'ประเภทคำขอ (lab และ laboratory หมายถึงห้องปฏิบัติการ)',
  })
  @IsIn(['equipment', 'laboratory', 'lab'])
  type: 'equipment' | 'laboratory' | 'lab';

  @ApiPropertyOptional({
    example: 'อุปกรณ์ไม่พร้อมให้ยืม',
    description: 'เหตุผลการปฏิเสธ บังคับส่งเมื่อ status เป็น rejected',
  })
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim() : value,
  )
  @ValidateIf(
    (body: ApproveRequestDto) =>
      body.status === 'rejected' || body.remark !== undefined,
  )
  @IsString({ message: 'เหตุผลการปฏิเสธต้องเป็นข้อความ' })
  @IsNotEmpty({ message: 'กรุณาระบุเหตุผลการปฏิเสธ' })
  remark?: string;
}
