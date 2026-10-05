-- CreateTable
CREATE TABLE "EquipmentSetRequestItem" (
    "id" TEXT NOT NULL,
    "detailId" TEXT NOT NULL,
    "equipmentSetId" TEXT NOT NULL,
    "quantity" INTEGER NOT NULL DEFAULT 1,

    CONSTRAINT "EquipmentSetRequestItem_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "EquipmentSetRequestItem_detailId_idx" ON "EquipmentSetRequestItem"("detailId");

-- CreateIndex
CREATE INDEX "EquipmentSetRequestItem_equipmentSetId_idx" ON "EquipmentSetRequestItem"("equipmentSetId");

-- CreateIndex
CREATE UNIQUE INDEX "EquipmentSetRequestItem_detailId_equipmentSetId_key" ON "EquipmentSetRequestItem"("detailId", "equipmentSetId");

-- AddForeignKey
ALTER TABLE "EquipmentSetRequestItem" ADD CONSTRAINT "EquipmentSetRequestItem_detailId_fkey" FOREIGN KEY ("detailId") REFERENCES "EquipmentDetail"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "EquipmentSetRequestItem" ADD CONSTRAINT "EquipmentSetRequestItem_equipmentSetId_fkey" FOREIGN KEY ("equipmentSetId") REFERENCES "EquipmentSet"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
