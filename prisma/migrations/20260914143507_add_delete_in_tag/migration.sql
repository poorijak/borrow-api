-- DropForeignKey
ALTER TABLE "EquipmentTag" DROP CONSTRAINT "EquipmentTag_equipmentId_fkey";

-- AddForeignKey
ALTER TABLE "EquipmentTag" ADD CONSTRAINT "EquipmentTag_equipmentId_fkey" FOREIGN KEY ("equipmentId") REFERENCES "Equipment"("id") ON DELETE CASCADE ON UPDATE CASCADE;
