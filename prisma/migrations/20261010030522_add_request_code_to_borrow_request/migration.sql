/*
  Warnings:

  - A unique constraint covering the columns `[requestCode]` on the table `BorrowRequest` will be added. If there are existing duplicate values, this will fail.
  - Added the required column `requestCode` to the `BorrowRequest` table without a default value. This is not possible if the table is not empty.

*/
-- 1. เพิ่ม column แบบ nullable ก่อน
ALTER TABLE "BorrowRequest" ADD COLUMN "requestCode" TEXT;

-- 2. Backfill ค่าให้ 3 แถวเดิม (เพื่อไม่ให้เป็น NULL)
UPDATE "BorrowRequest"
SET "requestCode" = 'CMM-' || lpad((floor(random() * 9000000 + 1000000)::bigint)::text, 7, '0')
WHERE "requestCode" IS NULL;

-- 3. ปรับ column เป็น NOT NULL
ALTER TABLE "BorrowRequest" ALTER COLUMN "requestCode" SET NOT NULL;

-- 4. สร้าง Unique Index
CREATE UNIQUE INDEX "BorrowRequest_requestCode_key" ON "BorrowRequest"("requestCode");


