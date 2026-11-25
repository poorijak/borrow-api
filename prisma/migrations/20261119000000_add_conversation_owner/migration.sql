-- Keep pre-existing rooms without guessing their owners.
ALTER TABLE "conversations" ADD COLUMN "userId" TEXT;

CREATE INDEX "conversations_userId_updatedAt_id_idx"
ON "conversations"("userId", "updatedAt", "id");

ALTER TABLE "conversations" ADD CONSTRAINT "conversations_userId_fkey"
FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Skip checking legacy rows, but require an owner on every future INSERT/UPDATE.
ALTER TABLE "conversations" ADD CONSTRAINT "conversations_userId_required"
CHECK ("userId" IS NOT NULL) NOT VALID;
