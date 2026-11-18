import {
  Controller,
  Post,
  Body,
  UploadedFile,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { AuthGuard } from '@nestjs/passport';
import { ApiBearerAuth, ApiBody, ApiConsumes, ApiTags } from '@nestjs/swagger';
import { memoryStorage } from 'multer';
import { Role } from '../admin/role.enum';
import { Roles } from '../common/decorators/role.decorator';
import { RoleGuard } from '../common/guards/role.guard';
import { DocumentsService } from './documents.service';
import { CreateDocumentDto } from './dto/create-document.dto';

@ApiTags('Documents')
@ApiBearerAuth()
@Controller('documents')
@UseGuards(AuthGuard('jwt'), RoleGuard)
@Roles(Role.ADMIN)
export class DocumentsController {
  constructor(private readonly documentsService: DocumentsService) {}

  @Post()
  @ApiConsumes('multipart/form-data')
  @ApiBody({
    schema: {
      type: 'object',
      required: ['file', 'title'],
      properties: {
        file: { type: 'string', format: 'binary' },
        title: { type: 'string', minLength: 1, maxLength: 180 },
        equipmentId: { type: 'string', format: 'uuid' },
        laboratoryId: { type: 'string', format: 'uuid' },
        documentType: {
          type: 'string',
          enum: ['MANUFACTURER_MANUAL', 'ADMIN_NOTE'],
          default: 'MANUFACTURER_MANUAL',
        },
      },
    },
  })
  @UseInterceptors(
    FileInterceptor('file', {
      storage: memoryStorage(),
      limits: { fileSize: 50 * 1024 * 1024, files: 1 },
    }),
  )
  uploadDocument(
    @UploadedFile() file: Express.Multer.File,
    @Body() body: CreateDocumentDto,
  ) {
    return this.documentsService.uploadDocument(
      file,
      body.title,
      body.equipmentId,
      body.laboratoryId,
      body.documentType,
    );
  }
}
