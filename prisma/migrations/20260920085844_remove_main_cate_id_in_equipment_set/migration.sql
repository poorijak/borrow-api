/*
  Warnings:

  - You are about to drop the column `mainCategoryId` on the `EquipmentSet` table. All the data in the column will be lost.

*/
-- DropForeignKey
ALTER TABLE "EquipmentSet" DROP CONSTRAINT "EquipmentSet_mainCategoryId_fkey";

-- DropIndex
DROP INDEX "EquipmentSet_mainCategoryId_status_idx";

-- AlterTable
ALTER TABLE "EquipmentSet" DROP COLUMN "mainCategoryId",
ADD COLUMN     "equipmentCategoryId" TEXT;

-- CreateIndex
CREATE INDEX "EquipmentSet_status_idx" ON "EquipmentSet"("status");

-- AddForeignKey
ALTER TABLE "EquipmentSet" ADD CONSTRAINT "EquipmentSet_equipmentCategoryId_fkey" FOREIGN KEY ("equipmentCategoryId") REFERENCES "EquipmentCategory"("id") ON DELETE SET NULL ON UPDATE CASCADE;
