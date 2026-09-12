/*
  Warnings:

  - You are about to drop the column `borrowedQty` on the `Equipment` table. All the data in the column will be lost.
  - You are about to drop the column `reservedQty` on the `Equipment` table. All the data in the column will be lost.
  - You are about to drop the column `totalStock` on the `Equipment` table. All the data in the column will be lost.
  - A unique constraint covering the columns `[userId]` on the table `BorrowBag` will be added. If there are existing duplicate values, this will fail.
  - A unique constraint covering the columns `[detailId,equipmentId]` on the table `EquipmentRequestItem` will be added. If there are existing duplicate values, this will fail.

*/
-- CreateEnum
CREATE TYPE "EquipmentTagStatus" AS ENUM ('available', 'borrowed', 'maintenance', 'lost', 'retired');

-- DropIndex
DROP INDEX "LabBooking_laboratoryId_slot_bookingDate_key";

-- AlterTable
ALTER TABLE "Equipment" DROP COLUMN "borrowedQty",
DROP COLUMN "reservedQty",
DROP COLUMN "totalStock";

-- CreateTable
CREATE TABLE "EquipmentTag" (
    "id" TEXT NOT NULL,
    "tagCode" TEXT NOT NULL,
    "status" "EquipmentTagStatus" NOT NULL DEFAULT 'available',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "equipmentId" TEXT NOT NULL,

    CONSTRAINT "EquipmentTag_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "EquipmentTag_tagCode_key" ON "EquipmentTag"("tagCode");

-- CreateIndex
CREATE INDEX "EquipmentTag_equipmentId_idx" ON "EquipmentTag"("equipmentId");

-- CreateIndex
CREATE INDEX "EquipmentTag_status_idx" ON "EquipmentTag"("status");

-- CreateIndex
CREATE INDEX "BagEquipmentItem_equipmentId_idx" ON "BagEquipmentItem"("equipmentId");

-- CreateIndex
CREATE INDEX "BagLabItem_bagId_idx" ON "BagLabItem"("bagId");

-- CreateIndex
CREATE UNIQUE INDEX "BorrowBag_userId_key" ON "BorrowBag"("userId");

-- CreateIndex
CREATE INDEX "BorrowRequest_userId_createdAt_idx" ON "BorrowRequest"("userId", "createdAt" DESC);

-- CreateIndex
CREATE INDEX "BorrowRequest_status_createdAt_idx" ON "BorrowRequest"("status", "createdAt" DESC);

-- CreateIndex
CREATE INDEX "Equipment_subCategoryId_status_idx" ON "Equipment"("subCategoryId", "status");

-- CreateIndex
CREATE INDEX "EquipmentDetail_subjectId_idx" ON "EquipmentDetail"("subjectId");

-- CreateIndex
CREATE INDEX "EquipmentDetail_teacherId_idx" ON "EquipmentDetail"("teacherId");

-- CreateIndex
CREATE INDEX "EquipmentDetail_status_idx" ON "EquipmentDetail"("status");

-- CreateIndex
CREATE INDEX "EquipmentDetail_returnDate_status_idx" ON "EquipmentDetail"("returnDate", "status");

-- CreateIndex
CREATE INDEX "EquipmentRequestItem_detailId_idx" ON "EquipmentRequestItem"("detailId");

-- CreateIndex
CREATE INDEX "EquipmentRequestItem_equipmentId_idx" ON "EquipmentRequestItem"("equipmentId");

-- CreateIndex
CREATE UNIQUE INDEX "EquipmentRequestItem_detailId_equipmentId_key" ON "EquipmentRequestItem"("detailId", "equipmentId");

-- CreateIndex
CREATE INDEX "EquipmentSubCategory_mainCategoryId_idx" ON "EquipmentSubCategory"("mainCategoryId");

-- CreateIndex
CREATE INDEX "LabBooking_laboratoryId_slot_bookingDate_idx" ON "LabBooking"("laboratoryId", "slot", "bookingDate");

-- CreateIndex
CREATE INDEX "LabBooking_detailId_idx" ON "LabBooking"("detailId");

-- CreateIndex
CREATE INDEX "LabBooking_status_expiresAt_idx" ON "LabBooking"("status", "expiresAt");

-- CreateIndex
CREATE INDEX "LabBooking_bookingDate_slot_status_idx" ON "LabBooking"("bookingDate", "slot", "status");

-- CreateIndex
CREATE INDEX "LabBookingDetail_subjectId_idx" ON "LabBookingDetail"("subjectId");

-- CreateIndex
CREATE INDEX "LabBookingDetail_status_idx" ON "LabBookingDetail"("status");

-- CreateIndex
CREATE INDEX "LabBookingDetail_teacherId_idx" ON "LabBookingDetail"("teacherId");

-- CreateIndex
CREATE INDEX "User_role_idx" ON "User"("role");

-- AddForeignKey
ALTER TABLE "EquipmentTag" ADD CONSTRAINT "EquipmentTag_equipmentId_fkey" FOREIGN KEY ("equipmentId") REFERENCES "Equipment"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
