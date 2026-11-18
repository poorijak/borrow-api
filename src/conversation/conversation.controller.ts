import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Post,
  UseGuards,
} from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';
import { ConversationService } from './conversation.service';
import { SendMessageDto } from './dto/send-message.dto';

@Controller('conversation')
@UseGuards(AuthGuard('jwt'))
export class ConversationController {
  constructor(private readonly conversationService: ConversationService) {}

  @Get()
  list() {
    return this.conversationService.list();
  }

  @Post()
  create() {
    return this.conversationService.createRoom();
  }

  @Get(':id/messages')
  messages(@Param('id', new ParseUUIDPipe()) id: string) {
    return this.conversationService.message(id);
  }

  @Post(':id/messages')
  send(
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body() input: SendMessageDto,
  ) {
    return this.conversationService.send(id, input);
  }
}
