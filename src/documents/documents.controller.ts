import {
  Controller,
  Post,
  Body,
  UploadedFile,
  UseGuards,
  UseInterceptors,
  Get,
  Query,
  Param,
  ParseUUIDPipe,
  Delete,
  Patch,
  Header,
  HttpCode,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { AuthGuard } from '@nestjs/passport';
import {
  ApiBadRequestResponse,
  ApiBadGatewayResponse,
  ApiConflictResponse,
  ApiBody,
  ApiConsumes,
  ApiCookieAuth,
  ApiForbiddenResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiParam,
  ApiProduces,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { memoryStorage } from 'multer';
import { EmbeddingModel } from '@prisma/client';
import { Role } from '../admin/role.enum';
import { Roles } from '../common/decorators/role.decorator';
import { RoleGuard } from '../common/guards/role.guard';
import { DocumentsService } from './documents.service';
import { CreateDocumentDto } from './dto/create-document.dto';
import { FindDocumentsDto } from './dto/find-documents.dto';
import { UpdateDocumentDto } from './dto/update-document.dto';
import {
  DocumentDetailEntity,
  DocumentErrorEntity,
  DocumentsResponseEntity,
} from './entities/document.entity';

export interface PdfUploadFile {
  originalname: string;
  buffer: Buffer;
}

@ApiTags('Documents')
@ApiCookieAuth()
@ApiUnauthorizedResponse({
  description: 'ไม่ได้เข้าสู่ระบบ หรือ access token หมดอายุ',
  type: DocumentErrorEntity,
})
@ApiForbiddenResponse({
  description: 'ต้องมีสิทธิ์ผู้ดูแลระบบ',
  type: DocumentErrorEntity,
})
@Controller('documents')
@UseGuards(AuthGuard('jwt'), RoleGuard)
@Roles(Role.ADMIN)
export class DocumentsController {
  constructor(private readonly documentsService: DocumentsService) {}

  @Get()
  @Roles(Role.ADMIN, Role.MODERATOR)
  @ApiOperation({
    summary: 'รายการเอกสารแบบแบ่งหน้า',
    description:
      'กรอง equipmentId และ documentType ร่วมกันได้ หากไม่ระบุจะคืนเอกสารทั้งหมด เรียงวันที่สร้างล่าสุดก่อน',
  })
  @ApiOkResponse({
    description: 'รายการเอกสารและ pagination ของผลที่กรองแล้ว',
    type: DocumentsResponseEntity,
  })
  @ApiBadRequestResponse({
    description:
      'page/limit ไม่ถูกต้อง, equipmentId ไม่ใช่ UUID หรือ documentType ไม่ตรง enum',
    type: DocumentErrorEntity,
  })
  findDocuments(@Query() query: FindDocumentsDto) {
    return this.documentsService.findDocuments(query);
  }

  @Get(':id')
  @Roles(Role.ADMIN, Role.MODERATOR)
  @ApiOperation({ summary: 'รายละเอียดเอกสารตาม ID' })
  @ApiParam({
    name: 'id',
    description: 'รหัสเอกสาร',
    format: 'uuid',
    example: '86f7ed92-7a8d-4a1c-90f7-0d674f5d05a5',
  })
  @ApiOkResponse({
    description: 'ข้อมูลเอกสาร พร้อมอุปกรณ์หรือห้องที่ผูกไว้',
    type: DocumentDetailEntity,
  })
  @ApiBadRequestResponse({
    description: 'id ไม่ใช่ UUID',
    type: DocumentErrorEntity,
  })
  @ApiNotFoundResponse({
    description: 'ไม่พบเอกสารนี้',
    type: DocumentErrorEntity,
  })
  findDocument(@Param('id', new ParseUUIDPipe()) id: string) {
    return this.documentsService.findDocument(id);
  }

  @Get(':id/file')
  @Roles(Role.ADMIN, Role.MODERATOR)
  @Header('Cache-Control', 'private, no-store')
  @ApiOperation({ summary: 'โหลดไฟล์ PDF จาก R2 สำหรับแสดงตัวอย่าง' })
  @ApiParam({ name: 'id', format: 'uuid', description: 'รหัสเอกสาร' })
  @ApiProduces('application/pdf')
  @ApiOkResponse({
    description: 'ไฟล์ PDF แบบ binary (frontend รับด้วย responseType: blob)',
    schema: { type: 'string', format: 'binary' },
  })
  @ApiBadRequestResponse({ description: 'id ไม่ใช่ UUID' })
  @ApiNotFoundResponse({ description: 'ไม่พบเอกสารหรือไฟล์ PDF' })
  @ApiBadGatewayResponse({ description: 'ไม่สามารถโหลดไฟล์จาก R2 ได้' })
  downloadPdf(@Param('id', new ParseUUIDPipe()) id: string) {
    return this.documentsService.downloadPdf(id);
  }

  @Get(':id/progress')
  @Roles(Role.ADMIN, Role.MODERATOR)
  async getProgress(@Param('id', new ParseUUIDPipe()) documentId: string) {
    return this.documentsService.getProgress(documentId);
  }

  @Post(':id/retry')
  @HttpCode(200)
  @ApiOperation({ summary: 'ประมวลผลเอกสารที่ failed ใหม่อีกครั้ง' })
  @ApiParam({ name: 'id', format: 'uuid', description: 'รหัสเอกสาร' })
  @ApiOkResponse({
    description: 'นำงานของเอกสารนี้กลับเข้าคิวแล้ว',
    schema: {
      type: 'object',
      properties: {
        status: { type: 'string', example: 'success' },
        documentId: { type: 'string', format: 'uuid' },
      },
    },
  })
  @ApiBadRequestResponse({ description: 'id ไม่ใช่ UUID' })
  @ApiNotFoundResponse({ description: 'ไม่พบเอกสารหรืองานประมวลผล' })
  @ApiConflictResponse({ description: 'งานนี้ไม่ได้อยู่ในสถานะ failed' })
  retryJob(@Param('id', new ParseUUIDPipe()) documentId: string) {
    return this.documentsService.retryJob(documentId);
  }

  @Delete(':id')
  @ApiOperation({ summary: 'ลบเอกสาร ไฟล์ PDF และข้อมูลที่ประมวลผลแล้ว' })
  @ApiOkResponse({
    schema: { type: 'object', properties: { success: { type: 'boolean' } } },
  })
  @ApiNotFoundResponse({ description: 'ไม่พบเอกสารนี้' })
  @ApiConflictResponse({ description: 'เอกสารกำลังประมวลผล กรุณารอให้เสร็จ' })
  deleteDocument(@Param('id', new ParseUUIDPipe()) id: string) {
    return this.documentsService.deleteDocument(id);
  }

  @Patch(':id')
  @ApiOperation({
    summary: 'แก้ไขชื่อ ประเภท และอุปกรณ์หรือห้องที่ผูกกับเอกสาร',
    description:
      'ไม่ส่ง ID เพื่อคงค่าเดิม ส่ง null เพื่อยกเลิกการผูก เลือกอุปกรณ์จะล้างห้องเดิม และเลือกห้องจะล้างอุปกรณ์เดิม',
  })
  @ApiOkResponse({ type: DocumentDetailEntity })
  @ApiNotFoundResponse({ description: 'ไม่พบเอกสารนี้' })
  updateDocument(
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body() body: UpdateDocumentDto,
  ) {
    return this.documentsService.updateDocument(id, body);
  }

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
        embeddingModel: {
          type: 'string',
          enum: Object.values(EmbeddingModel),
          default: new CreateDocumentDto().embeddingModel,
        },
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
    @UploadedFile() file: PdfUploadFile,
    @Body() body: CreateDocumentDto,
  ) {
    return this.documentsService.uploadDocument(
      file,
      body.title,
      body.equipmentId,
      body.laboratoryId,
      body.documentType,
      body.embeddingModel,
    );
  }
}
