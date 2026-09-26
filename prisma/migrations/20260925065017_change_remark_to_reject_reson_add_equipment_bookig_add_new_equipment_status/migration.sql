/*
  Warnings:

  - You are about to drop the column `remark` on the `EquipmentDetail` table. All the data in the column will be lost.
  - You are about to drop the column `remark` on the `LabBookingDetail` table. All the data in the column will be lost.

*/
-- AlterEnum
-- This migration adds more than one value to an enum.
-- With PostgreSQL versions 11 and earlier, this is not possible
-- in a single migration. This can be worked around by creating
-- multiple migrations, each migration adding only one value to
-- the enum.


ALTER TYPE "EquipmentStatus" ADD VALUE 'expired';
ALTER TYPE "EquipmentStatus" ADD VALUE 'overDue';

-- AlterTable
ALTER TABLE "EquipmentDetail" DROP COLUMN "remark",
ADD COLUMN     "rejectReason" TEXT;

-- AlterTable
ALTER TABLE "LabBookingDetail" DROP COLUMN "remark",
ADD COLUMN     "rejectReason" TEXT;

-- CreateTable
CREATE TABLE "EquipmentBooking" (
    "id" TEXT NOT NULL,
    "equipmentId" TEXT NOT NULL,
    "detailId" TEXT NOT NULL,
    "bookingDate" TIMESTAMP(3) NOT NULL,
    "returnDate" TIMESTAMP(3) NOT NULL,
    "status" "EquipmentStatus" NOT NULL DEFAULT 'pending',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "teacherId" TEXT,
    "teacherApprovedAt" TIMESTAMP(3),
    "teacherRejectedAt" TIMESTAMP(3),
    "staffId" TEXT,
    "staffApprovedAt" TIMESTAMP(3),
    "staffRejectedAt" TIMESTAMP(3),

    CONSTRAINT "EquipmentBooking_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "EquipmentBooking_equipmentId_bookingDate_idx" ON "EquipmentBooking"("equipmentId", "bookingDate");

-- CreateIndex
CREATE INDEX "EquipmentBooking_detailId_idx" ON "EquipmentBooking"("detailId");

-- CreateIndex
CREATE INDEX "EquipmentBooking_status_expiresAt_idx" ON "EquipmentBooking"("status", "expiresAt");

-- CreateIndex
CREATE INDEX "EquipmentBooking_bookingDate_status_idx" ON "EquipmentBooking"("bookingDate", "status");

-- AddForeignKey
ALTER TABLE "EquipmentBooking" ADD CONSTRAINT "EquipmentBooking_detailId_fkey" FOREIGN KEY ("detailId") REFERENCES "EquipmentDetail"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "EquipmentBooking" ADD CONSTRAINT "EquipmentBooking_equipmentId_fkey" FOREIGN KEY ("equipmentId") REFERENCES "Equipment"("id") ON DELETE CASCADE ON UPDATE CASCADE;
