/*
  Warnings:

  - A unique constraint covering the columns `[detailId,equipmentId,borrowDate,returnDate]` on the table `EquipmentRequestItem` will be added. If there are existing duplicate values, this will fail.
  - A unique constraint covering the columns `[detailId,equipmentSetId,borrowDate,returnDate]` on the table `EquipmentSetRequestItem` will be added. If there are existing duplicate values, this will fail.
  - Added the required column `borrowDate` to the `EquipmentRequestItem` table without a default value. This is not possible if the table is not empty.
  - Added the required column `returnDate` to the `EquipmentRequestItem` table without a default value. This is not possible if the table is not empty.
  - Added the required column `borrowDate` to the `EquipmentSetRequestItem` table without a default value. This is not possible if the table is not empty.
  - Added the required column `returnDate` to the `EquipmentSetRequestItem` table without a default value. This is not possible if the table is not empty.

*/

-- 1. เพิ่ม column แบบ nullable ก่อนสำหรับ EquipmentRequestItem
ALTER TABLE "EquipmentRequestItem" ADD COLUMN "borrowDate" TIMESTAMP(3);
ALTER TABLE "EquipmentRequestItem" ADD COLUMN "returnDate" TIMESTAMP(3);

-- 2. เพิ่ม column แบบ nullable ก่อนสำหรับ EquipmentSetRequestItem
ALTER TABLE "EquipmentSetRequestItem" ADD COLUMN "borrowDate" TIMESTAMP(3);
ALTER TABLE "EquipmentSetRequestItem" ADD COLUMN "returnDate" TIMESTAMP(3);

-- 3. Backfill ค่าให้ EquipmentRequestItem จาก EquipmentBooking
UPDATE "EquipmentRequestItem" eri
SET "borrowDate" = COALESCE(
  (SELECT eb."bookingDate" FROM "EquipmentBooking" eb WHERE eb."detailId" = eri."detailId" AND eb."equipmentId" = eri."equipmentId" LIMIT 1),
  (SELECT eb."bookingDate" FROM "EquipmentBooking" eb WHERE eb."detailId" = eri."detailId" LIMIT 1),
  NOW()
),
"returnDate" = COALESCE(
  (SELECT eb."returnDate" FROM "EquipmentBooking" eb WHERE eb."detailId" = eri."detailId" AND eb."equipmentId" = eri."equipmentId" LIMIT 1),
  (SELECT eb."returnDate" FROM "EquipmentBooking" eb WHERE eb."detailId" = eri."detailId" LIMIT 1),
  NOW()
)
WHERE eri."borrowDate" IS NULL OR eri."returnDate" IS NULL;

-- 4. Backfill ค่าให้ EquipmentSetRequestItem จาก EquipmentBooking
UPDATE "EquipmentSetRequestItem" esri
SET "borrowDate" = COALESCE(
  (SELECT eb."bookingDate" FROM "EquipmentBooking" eb WHERE eb."detailId" = esri."detailId" LIMIT 1),
  NOW()
),
"returnDate" = COALESCE(
  (SELECT eb."returnDate" FROM "EquipmentBooking" eb WHERE eb."detailId" = esri."detailId" LIMIT 1),
  NOW()
)
WHERE esri."borrowDate" IS NULL OR esri."returnDate" IS NULL;

-- 5. ปรับ columns เป็น NOT NULL
ALTER TABLE "EquipmentRequestItem" ALTER COLUMN "borrowDate" SET NOT NULL;
ALTER TABLE "EquipmentRequestItem" ALTER COLUMN "returnDate" SET NOT NULL;

ALTER TABLE "EquipmentSetRequestItem" ALTER COLUMN "borrowDate" SET NOT NULL;
ALTER TABLE "EquipmentSetRequestItem" ALTER COLUMN "returnDate" SET NOT NULL;

-- 6. ลบ Unique Index เก่า
DROP INDEX IF EXISTS "EquipmentRequestItem_detailId_equipmentId_key";
DROP INDEX IF EXISTS "EquipmentSetRequestItem_detailId_equipmentSetId_key";

-- 7. สร้าง Unique Index ใหม่ที่รวม borrowDate และ returnDate
CREATE UNIQUE INDEX "EquipmentRequestItem_detailId_equipmentId_borrowDate_returnDate_key" ON "EquipmentRequestItem"("detailId", "equipmentId", "borrowDate", "returnDate");
CREATE UNIQUE INDEX "EquipmentSetRequestItem_detailId_equipmentSetId_borrowDate_returnDate_key" ON "EquipmentSetRequestItem"("detailId", "equipmentSetId", "borrowDate", "returnDate");
