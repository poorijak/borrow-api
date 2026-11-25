-- AlterTable
ALTER TABLE "conversation_messages" ADD COLUMN "equipmentIds" TEXT[] DEFAULT ARRAY[]::TEXT[];
