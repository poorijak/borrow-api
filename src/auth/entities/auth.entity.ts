import { ApiProperty } from '@nestjs/swagger';
import { IsNotEmpty, IsString } from 'class-validator';

export class GetTokenDto {
  @ApiProperty({
    example: '8ac5eeff-a786-4e65-8c8b-1c1c26d379b8',
    description: 'User ID ที่ต้องการสร้าง Token',
  })
  @IsNotEmpty()
  @IsString()
  userId: string;
}

export class GetTokenResponseEntity {
  @ApiProperty({
    example: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...',
    description: 'JWT Access Token',
  })
  accessToken: string;
}
