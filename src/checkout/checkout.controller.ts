import { Controller, Post, Body, Get, Param, UseGuards } from '@nestjs/common';
import { CheckoutService } from './checkout.service';
import { ZodValidationPipe } from 'src/common/pipe/zod-validator';
import { borrowSchema, type BorrowValues } from '@/schemas';
import { JwtAuthGuard } from 'src/common/guards/jwt-auth.guard';
import { GetUser } from 'src/common/guards/getUser';
import { type AuthUser } from '@/types';
import { ApiBody, ApiParam, ApiResponse, ApiTags } from '@nestjs/swagger';
import { BorrowRequestEntity } from './entities/checkout.entity';

@ApiTags('Checkout')
@Controller('checkout')
export class CheckoutController {
  constructor(private readonly checkoutService: CheckoutService) {}

  @Post()
  @UseGuards(JwtAuthGuard)
  @ApiBody({
    schema: {
      type: 'object',
      required: ['fullName', 'studentId', 'phone', 'email', 'idCardImage'],
      properties: {
        userId: {
          type: 'string',
          example: 'user-uuid-001',
          description: 'รหัสผู้ใช้ (ถ้าไม่ส่งจะใช้จาก JWT)',
        },
        fullName: { type: 'string', example: 'สมศักดิ์ รักเรียน' },
        studentId: { type: 'string', example: '64010123' },
        phone: { type: 'string', example: '0812345678' },
        email: { type: 'string', example: 'somsak@example.com' },
        educationLevel: { type: 'string', example: 'ปริญญาตรี' },
        idCardImage: { type: 'string', example: 'uploads/cards/card.jpg' },
      },
    },
  })
  @ApiResponse({
    status: 201,
    type: BorrowRequestEntity,
    description: 'Checkout request created',
  })
  create(
    @Body(new ZodValidationPipe(borrowSchema)) data: BorrowValues,
    @GetUser() currentUser: AuthUser,
  ) {
    return this.checkoutService.checkout(data, currentUser);
  }

  @Get(':userId')
  @ApiParam({ name: 'userId', type: String, description: 'User ID' })
  @ApiResponse({
    status: 200,
    type: [BorrowRequestEntity],
    description: 'Get all requests by user ID',
  })
  findRequestByUserId(@Param('userId') userId: string) {
    return this.checkoutService.findRequest(userId);
  }
}
