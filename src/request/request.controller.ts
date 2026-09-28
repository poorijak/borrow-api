import { Controller, Get, Param, Query, UseGuards } from '@nestjs/common';
import { RequestService } from './request.service';
import { GetRequestsQueryDto } from './dto/requestDto';
import { JwtAuthGuard } from 'src/common/guards/jwt-auth.guard';
import { GetUser } from 'src/common/guards/getUser';
import type { User } from '@/types';
import { ApiParam, ApiResponse, ApiTags } from '@nestjs/swagger';
import { BorrowRequestResponse } from './entities/request.entity';

@ApiTags('Request')
@Controller('request')
export class RequestController {
  constructor(private readonly requestService: RequestService) {}

  @Get('admin')
  @ApiResponse({
    status: 200,
    type: BorrowRequestResponse,
    description: 'Get paginated borrow requests for admin',
  })
  findAll(@Query() query: GetRequestsQueryDto) {
    return this.requestService.getPaginatedRequests(query);
  }

  @Get('me')
  @UseGuards(JwtAuthGuard)
  @ApiResponse({
    status: 200,
    type: BorrowRequestResponse,
    description: 'Get current user borrow requests',
  })
  findMyRequests(@GetUser() user: User, @Query() query: GetRequestsQueryDto) {
    return this.requestService.getMyPaginatedRequests(user.id, query);
  }

  @Get(':id')
  @ApiParam({ name: 'id', type: String, description: 'Request ID' })
  @ApiResponse({
    status: 200,
    description: 'Get request detail by ID',
  })
  findById(@Param('id') id: string) {
    return this.requestService.getRequestById(id);
  }
}
