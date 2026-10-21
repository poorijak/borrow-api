-- Add nullable columns first so existing records can be backfilled.
ALTER TABLE "EquipmentDetail"
ADD COLUMN "createdAt" TIMESTAMP(3),
ADD COLUMN "updatedAt" TIMESTAMP(3);

ALTER TABLE "LabBookingDetail"
ADD COLUMN "createdAt" TIMESTAMP(3),
ADD COLUMN "updatedAt" TIMESTAMP(3);

-- Existing details inherit timestamps from their parent request.
UPDATE "EquipmentDetail" AS detail
SET "createdAt" = request."createdAt", "updatedAt" = request."updatedAt"
FROM "BorrowRequest" AS request
WHERE detail."requestId" = request."id";

UPDATE "LabBookingDetail" AS detail
SET "createdAt" = request."createdAt", "updatedAt" = request."updatedAt"
FROM "BorrowRequest" AS request
WHERE detail."requestId" = request."id";

ALTER TABLE "EquipmentDetail"
ALTER COLUMN "createdAt" SET DEFAULT CURRENT_TIMESTAMP,
ALTER COLUMN "createdAt" SET NOT NULL,
ALTER COLUMN "updatedAt" SET NOT NULL;

ALTER TABLE "LabBookingDetail"
ALTER COLUMN "createdAt" SET DEFAULT CURRENT_TIMESTAMP,
ALTER COLUMN "createdAt" SET NOT NULL,
ALTER COLUMN "updatedAt" SET NOT NULL;
