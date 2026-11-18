-- CreateEnum
CREATE EXTENSION IF NOT EXISTS vector;
CREATE TYPE "DocumentStatus" AS ENUM ('UPLOADED', 'QUEUED', 'PROCESSING', 'READY', 'FAILED');

-- CreateEnum
CREATE TYPE "ProcessingBatchStatus" AS ENUM ('PENDING', 'PROCESSING', 'COMPLETED', 'FAILED');

-- CreateEnum
CREATE TYPE "SourceType" AS ENUM ('TEXT', 'OCR', 'IMAGE_DESCRIPTION');

-- CreateEnum
CREATE TYPE "DocumentsType" AS ENUM ('MANUFACTURER_MANUAL', 'ADMIN_NOTE');

-- CreateEnum
CREATE TYPE "ConversationMessageRole" AS ENUM ('USER', 'ASSISTANT');

-- CreateTable
CREATE TABLE "documents" (
    "id" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "originalFilename" TEXT NOT NULL,
    "storageKey" TEXT NOT NULL,
    "mimeType" TEXT NOT NULL,
    "sizeBytes" BIGINT NOT NULL,
    "fileHash" TEXT NOT NULL,
    "pageCount" INTEGER,
    "embeddingModel" TEXT NOT NULL DEFAULT 'jina-embeddings-v4',
    "documentType" "DocumentsType" NOT NULL DEFAULT 'MANUFACTURER_MANUAL',
    "equipmentId" TEXT,
    "labId" TEXT,
    "status" "DocumentStatus" NOT NULL DEFAULT 'UPLOADED',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "documents_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "documents_chunk" (
    "id" TEXT NOT NULL,
    "documentId" TEXT NOT NULL,
    "chunkIndex" INTEGER NOT NULL,
    "content" TEXT NOT NULL,
    "embeddingText" TEXT NOT NULL,
    "tokenCount" INTEGER NOT NULL,
    "pageStart" INTEGER NOT NULL,
    "pageEnd" INTEGER NOT NULL,
    "sourceMetadata" JSONB,
    "sourceType" "SourceType" NOT NULL DEFAULT 'TEXT',
    "embedding" vector(1024) NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "documents_chunk_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "document_processing_batch" (
    "id" TEXT NOT NULL,
    "documentId" TEXT NOT NULL,
    "pageStart" INTEGER NOT NULL,
    "pageEnd" INTEGER NOT NULL,
    "status" "ProcessingBatchStatus" NOT NULL DEFAULT 'PENDING',
    "errorCode" TEXT,
    "errorMessage" TEXT,
    "skippedPages" INTEGER[] DEFAULT ARRAY[]::INTEGER[],
    "completedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "document_processing_batch_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "conversations" (
    "id" TEXT NOT NULL,
    "title" TEXT NOT NULL DEFAULT 'บทสนทนาใหม่',
    "summary" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "conversations_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "conversation_messages" (
    "id" TEXT NOT NULL,
    "conversationId" TEXT NOT NULL,
    "sequence" SERIAL NOT NULL,
    "role" "ConversationMessageRole" NOT NULL,
    "content" TEXT NOT NULL,
    "clientRequestId" TEXT,
    "sources" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "conversation_messages_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "documents_id_key" ON "documents"("id");

-- CreateIndex
CREATE INDEX "documents_fileHash_idx" ON "documents"("fileHash");

-- CreateIndex
CREATE INDEX "documents_status_createdAt_idx" ON "documents"("status", "createdAt");

-- CreateIndex
CREATE INDEX "documents_equipmentId_idx" ON "documents"("equipmentId");

-- CreateIndex
CREATE INDEX "documents_labId_idx" ON "documents"("labId");

-- CreateIndex
CREATE UNIQUE INDEX "documents_storageKey_key" ON "documents"("storageKey");

-- CreateIndex
CREATE UNIQUE INDEX "documents_chunk_id_key" ON "documents_chunk"("id");

-- CreateIndex
CREATE INDEX "documents_chunk_documentId_idx" ON "documents_chunk"("documentId");

-- CreateIndex
CREATE UNIQUE INDEX "documents_chunk_documentId_pageStart_pageEnd_chunkIndex_key" ON "documents_chunk"("documentId", "pageStart", "pageEnd", "chunkIndex");

-- CreateIndex
CREATE INDEX "document_processing_batch_documentId_status_idx" ON "document_processing_batch"("documentId", "status");

-- CreateIndex
CREATE UNIQUE INDEX "document_processing_batch_documentId_pageStart_pageEnd_key" ON "document_processing_batch"("documentId", "pageStart", "pageEnd");

-- CreateIndex
CREATE INDEX "conversations_updatedAt_id_idx" ON "conversations"("updatedAt", "id");

-- CreateIndex
CREATE UNIQUE INDEX "conversation_messages_sequence_key" ON "conversation_messages"("sequence");

-- CreateIndex
CREATE INDEX "conversation_messages_conversationId_sequence_idx" ON "conversation_messages"("conversationId", "sequence");

-- CreateIndex
CREATE UNIQUE INDEX "conversation_messages_conversationId_clientRequestId_role_key" ON "conversation_messages"("conversationId", "clientRequestId", "role");

-- AddForeignKey
ALTER TABLE "documents" ADD CONSTRAINT "documents_equipmentId_fkey" FOREIGN KEY ("equipmentId") REFERENCES "Equipment"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "documents" ADD CONSTRAINT "documents_labId_fkey" FOREIGN KEY ("labId") REFERENCES "Laboratory"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "documents_chunk" ADD CONSTRAINT "documents_chunk_documentId_fkey" FOREIGN KEY ("documentId") REFERENCES "documents"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "document_processing_batch" ADD CONSTRAINT "document_processing_batch_documentId_fkey" FOREIGN KEY ("documentId") REFERENCES "documents"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "conversation_messages" ADD CONSTRAINT "conversation_messages_conversationId_fkey" FOREIGN KEY ("conversationId") REFERENCES "conversations"("id") ON DELETE CASCADE ON UPDATE CASCADE;
