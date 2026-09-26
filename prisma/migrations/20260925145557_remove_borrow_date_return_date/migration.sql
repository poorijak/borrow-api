/*
  Warnings:

  - You are about to drop the column `actualReturnDate` on the `EquipmentDetail` table. All the data in the column will be lost.
  - You are about to drop the column `borrowDate` on the `EquipmentDetail` table. All the data in the column will be lost.
  - You are about to drop the column `returnDate` on the `EquipmentDetail` table. All the data in the column will be lost.

*/
-- DropIndex
DROP INDEX "EquipmentDetail_returnDate_status_idx";

-- AlterTable
ALTER TABLE "EquipmentBooking" ADD COLUMN     "equipmentCategoryId" TEXT;

-- AlterTable
ALTER TABLE "EquipmentDetail" DROP COLUMN "actualReturnDate",
DROP COLUMN "borrowDate",
DROP COLUMN "returnDate";

-- AddForeignKey
ALTER TABLE "EquipmentBooking" ADD CONSTRAINT "EquipmentBooking_equipmentCategoryId_fkey" FOREIGN KEY ("equipmentCategoryId") REFERENCES "EquipmentCategory"("id") ON DELETE SET NULL ON UPDATE CASCADE;
