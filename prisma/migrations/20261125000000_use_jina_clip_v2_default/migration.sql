-- Change only the default for new documents; existing vectors retain their model.
ALTER TABLE "documents" ALTER COLUMN "embeddingModel" SET DEFAULT 'jina-clip-v2';
