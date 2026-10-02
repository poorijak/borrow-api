-- AlterTable
ALTER TABLE "EquipmentSet" ADD COLUMN IF NOT EXISTS "borrowedQty" INTEGER NOT NULL DEFAULT 0;

-- AlterTable
ALTER TABLE "EquipmentSetItem" DROP COLUMN IF EXISTS "borrowedQty";

-- CreateTable
CREATE TABLE IF NOT EXISTS "BagEquipmentSetItem" (
    "id" TEXT NOT NULL,
    "itemCount" INTEGER NOT NULL DEFAULT 1,
    "bagId" TEXT NOT NULL,
    "equipmentSetId" TEXT NOT NULL,
    "borrowDate" TIMESTAMP(3) NOT NULL,
    "returnDate" TIMESTAMP(3) NOT NULL,
    "isSelected" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "BagEquipmentSetItem_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX IF NOT EXISTS "BagEquipmentSetItem_equipmentSetId_idx" ON "BagEquipmentSetItem"("equipmentSetId");

-- CreateIndex
CREATE INDEX IF NOT EXISTS "BagEquipmentSetItem_bagId_idx" ON "BagEquipmentSetItem"("bagId");

-- CreateIndex
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_indexes 
        WHERE indexname = 'BagEquipmentSetItem_bagId_equipmentSetId_borrowDate_returnD_key'
    ) THEN
        CREATE UNIQUE INDEX "BagEquipmentSetItem_bagId_equipmentSetId_borrowDate_returnD_key" 
        ON "BagEquipmentSetItem"("bagId", "equipmentSetId", "borrowDate", "returnDate");
    END IF;
END $$;

-- AddForeignKey
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint WHERE conname = 'BagEquipmentSetItem_bagId_fkey'
    ) THEN
        ALTER TABLE "BagEquipmentSetItem" 
        ADD CONSTRAINT "BagEquipmentSetItem_bagId_fkey" 
        FOREIGN KEY ("bagId") REFERENCES "BorrowBag"("id") ON DELETE CASCADE ON UPDATE CASCADE;
    END IF;
END $$;

-- AddForeignKey
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint WHERE conname = 'BagEquipmentSetItem_equipmentSetId_fkey'
    ) THEN
        ALTER TABLE "BagEquipmentSetItem" 
        ADD CONSTRAINT "BagEquipmentSetItem_equipmentSetId_fkey" 
        FOREIGN KEY ("equipmentSetId") REFERENCES "EquipmentSet"("id") ON DELETE CASCADE ON UPDATE CASCADE;
    END IF;
END $$;
