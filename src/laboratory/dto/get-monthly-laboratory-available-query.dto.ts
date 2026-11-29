import { ApiProperty } from '@nestjs/swagger';
import { IsString, Length, Matches } from 'class-validator';

export class GetMonthlyLaboratoryAvailableQueryDto {
  @ApiProperty({
    example: '2026-11',
    pattern: '^[1-9]\\d{3}-(0[1-9]|1[0-2])$',
    description: 'ปีและเดือน YYYY-MM ตามเวลา Asia/Bangkok',
  })
  @IsString()
  @Length(7, 7)
  @Matches(/^[1-9]\d{3}-(0[1-9]|1[0-2])$/)
  month!: string;
}
