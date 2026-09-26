/*
  Warnings:

  - Added the required column `equipmentTagId` to the `EquipmentBooking` table without a default value. This is not possible if the table is not empty.

*/
-- AlterTable
ALTER TABLE "EquipmentBooking" ADD COLUMN     "equipmentTagId" TEXT NOT NULL;

-- CreateIndex
CREATE INDEX "EquipmentBooking_equipmentTagId_bookingDate_idx" ON "EquipmentBooking"("equipmentTagId", "bookingDate");

-- AddForeignKey
ALTER TABLE "EquipmentBooking" ADD CONSTRAINT "EquipmentBooking_equipmentTagId_fkey" FOREIGN KEY ("equipmentTagId") REFERENCES "EquipmentTag"("id") ON DELETE CASCADE ON UPDATE CASCADE;
