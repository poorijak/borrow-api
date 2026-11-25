import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';
import { ConversationService } from './conversation.service';
import { SendMessageDto } from './dto/send-message.dto';
import { FindConversationsDto } from './dto/find-conversations.dto';
import { GetUser } from '../common/guards/getUser';
import type { AuthUser } from '../types/auth';

@Controller('conversation')
@UseGuards(AuthGuard('jwt'))
export class ConversationController {
  constructor(private readonly conversationService: ConversationService) {}

  @Get()
  list(@GetUser() user: AuthUser, @Query() query: FindConversationsDto) {
    return this.conversationService.list(user.userId, query);
  }

  @Post()
  create(@GetUser() user: AuthUser) {
    return this.conversationService.createRoom(user.userId);
  }

  @Get(':id/messages')
  messages(
    @Param('id', new ParseUUIDPipe()) id: string,
    @GetUser() user: AuthUser,
  ) {
    return this.conversationService.message(id, user.userId);
  }

  @Post(':id/messages')
  send(
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body() input: SendMessageDto,
    @GetUser() user: AuthUser,
  ) {
    return this.conversationService.send(id, input, user.userId);
  }
}
