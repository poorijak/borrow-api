import {
  BagEquipmentItemEntity,
  BagEquipmentSetItemEntity,
} from '@/my-bag/entities/bag.entity';
import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from 'prisma/prisma.service';

interface generateEquipmentEntity {
  prisma: PrismaService | Prisma.TransactionClient;
  equipmentItems: BagEquipmentItemEntity[];
  equipmentSetItems: BagEquipmentSetItemEntity[];
}

// export const generateEquipmentEntity = async ({
//   prisma,
//   equipmentItems,
//   equipmentSetItems,
// }: generateEquipmentEntity) => {
//   const singleEqIds = equipmentItems.map((eq) => eq.equipmentId);
//   const setEqIds = equipmentSetItems.flatMap((set) =>
//     set.equipmentSet.equipmentSetItems.map((eq) => eq.equipment.id),
//   );
// };
