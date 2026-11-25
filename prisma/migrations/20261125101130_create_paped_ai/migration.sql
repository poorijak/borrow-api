-- CreateTable
CREATE TABLE "papedAI" (
    "id" TEXT NOT NULL,
    "activeEmbedding" "EmbeddingModel" NOT NULL DEFAULT 'JINA_EMBEDDINGS_V4',
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "papedAI_pkey" PRIMARY KEY ("id")
);
