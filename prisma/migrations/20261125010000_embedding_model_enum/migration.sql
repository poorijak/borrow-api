BEGIN;

CREATE TYPE "EmbeddingModel" AS ENUM ('JINA_CLIP_V2', 'JINA_EMBEDDINGS_V4');

ALTER TABLE "documents" ALTER COLUMN "embeddingModel" DROP DEFAULT;
ALTER TABLE "documents" ALTER COLUMN "embeddingModel" TYPE "EmbeddingModel"
USING (
  CASE "embeddingModel"
    WHEN 'jina-clip-v2' THEN 'JINA_CLIP_V2'
    WHEN 'jina-embeddings-v4' THEN 'JINA_EMBEDDINGS_V4'
    ELSE "embeddingModel"
  END
)::"EmbeddingModel";
ALTER TABLE "documents" ALTER COLUMN "embeddingModel" SET DEFAULT 'JINA_CLIP_V2';

COMMIT;
