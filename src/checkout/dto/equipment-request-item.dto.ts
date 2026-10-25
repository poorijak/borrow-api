import { ApiProperty } from '@nestjs/swagger';

export class EquipmentRequestItemDto {
  @ApiProperty({ example: 'req-item-1' })
  id: string;

  @ApiProperty({ example: 2 })
  quantity: number;

  @ApiProperty({ example: 'eq-001' })
  equipmentId: string;

  @ApiProperty({ example: '2026-10-11T00:00:00.000Z' })
  borrowDate: Date;

  @ApiProperty({ example: '2026-10-14T00:00:00.000Z' })
  returnDate: Date;
}
