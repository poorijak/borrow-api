/*
  Warnings:

  - You are about to drop the column `equipmentCategoryId` on the `EquipmentSet` table. All the data in the column will be lost.
  - You are about to drop the column `reservedAt` on the `LabBooking` table. All the data in the column will be lost.

*/
-- DropForeignKey
ALTER TABLE "EquipmentSet" DROP CONSTRAINT "EquipmentSet_equipmentCategoryId_fkey";

-- AlterTable
ALTER TABLE "EquipmentSet" DROP COLUMN "equipmentCategoryId";

-- AlterTable
ALTER TABLE "LabBooking" DROP COLUMN "reservedAt",
ADD COLUMN     "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP;
