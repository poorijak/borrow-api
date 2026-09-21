-- CreateTable
CREATE TABLE "EquipmentSet" (
    "id" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "status" "ActiveStatus" NOT NULL DEFAULT 'active',
    "description" TEXT,
    "mainImage" TEXT NOT NULL,
    "mainCategoryId" TEXT NOT NULL,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "EquipmentSet_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "EquipmentSetItem" (
    "id" TEXT NOT NULL,
    "setId" TEXT NOT NULL,
    "equipmentId" TEXT NOT NULL,
    "quantity" INTEGER NOT NULL DEFAULT 1,

    CONSTRAINT "EquipmentSetItem_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "EquipmentSet_title_key" ON "EquipmentSet"("title");

-- CreateIndex
CREATE INDEX "EquipmentSet_mainCategoryId_status_idx" ON "EquipmentSet"("mainCategoryId", "status");

-- CreateIndex
CREATE INDEX "EquipmentSetItem_setId_idx" ON "EquipmentSetItem"("setId");

-- CreateIndex
CREATE UNIQUE INDEX "EquipmentSetItem_setId_equipmentId_key" ON "EquipmentSetItem"("setId", "equipmentId");

-- AddForeignKey
ALTER TABLE "EquipmentSet" ADD CONSTRAINT "EquipmentSet_mainCategoryId_fkey" FOREIGN KEY ("mainCategoryId") REFERENCES "EquipmentCategory"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "EquipmentSetItem" ADD CONSTRAINT "EquipmentSetItem_setId_fkey" FOREIGN KEY ("setId") REFERENCES "EquipmentSet"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "EquipmentSetItem" ADD CONSTRAINT "EquipmentSetItem_equipmentId_fkey" FOREIGN KEY ("equipmentId") REFERENCES "Equipment"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
