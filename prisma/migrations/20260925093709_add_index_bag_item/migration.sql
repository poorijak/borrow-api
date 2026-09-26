/*
  Warnings:

  - A unique constraint covering the columns `[bagId,equipmentId,borrowDate,returnDate]` on the table `BagEquipmentItem` will be added. If there are existing duplicate values, this will fail.

*/
-- DropIndex
DROP INDEX "BagEquipmentItem_bagId_equipmentId_key";

-- CreateIndex
CREATE UNIQUE INDEX "BagEquipmentItem_bagId_equipmentId_borrowDate_returnDate_key" ON "BagEquipmentItem"("bagId", "equipmentId", "borrowDate", "returnDate");
