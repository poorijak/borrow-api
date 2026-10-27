-- Existing bookings and bookings originating from equipment sets remain unlinked.
-- Their source item cannot be inferred safely from equipmentId and dates alone.
ALTER TABLE "EquipmentBooking" ADD COLUMN "requestItemId" TEXT;
CREATE INDEX "EquipmentBooking_requestItemId_idx" ON "EquipmentBooking"("requestItemId");
ALTER TABLE "EquipmentBooking" ADD CONSTRAINT "EquipmentBooking_requestItemId_fkey"
FOREIGN KEY ("requestItemId") REFERENCES "EquipmentRequestItem"("id")
ON DELETE RESTRICT ON UPDATE CASCADE;
