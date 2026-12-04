import { Body, Controller, Get, Patch, UseGuards } from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';
import { Role } from '../admin/role.enum';
import { Roles } from '../common/decorators/role.decorator';
import { RoleGuard } from '../common/guards/role.guard';
import { PapedAiService } from './paped-ai.service';
import { UpdateEmbeddingModelDto } from './dto/update-embedding-model.dto';

@Controller('paped-ai')
@UseGuards(AuthGuard('jwt'), RoleGuard)
@Roles(Role.ADMIN)
export class PapedAiController {
  constructor(private readonly papedAiService: PapedAiService) {}

  @Get('embedding-model')
  @Roles(Role.ADMIN, Role.MODERATOR)
  getEmbeddingModel() {
    return this.papedAiService.getEmbeddingModel();
  }

  @Patch('embedding-model')
  updateEmbeddingModel(@Body() body: UpdateEmbeddingModelDto) {
    return this.papedAiService.updateEmbeddingModel(body);
  }
}
