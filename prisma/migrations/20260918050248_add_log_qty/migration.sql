-- AlterTable
ALTER TABLE "Course" ADD COLUMN     "usageCount" INTEGER NOT NULL DEFAULT 0;

-- AlterTable
ALTER TABLE "Equipment" ADD COLUMN     "borrowedQty" INTEGER NOT NULL DEFAULT 0;
