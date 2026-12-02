import { PrismaClient } from '@prisma/client';
import { seedEquipmentCategory } from './equipment-category.seed';
import { seedEquipmentSubCategory } from './equipment-sub-category.seed';
import { seedEquipment } from './equipment';
import { seedEquipmentSet } from './equipment-set.seed';
import { seedCourse } from './course.seed';
import { seedLaboratory } from './laboratory.seed';
import { seedUser } from './user.seed';
import { seedDocuments } from './documents.seed';

export async function runSeeds(prisma: PrismaClient) {
  console.log('🌱 Start seeding...');

  await seedUser(prisma);
  await seedEquipmentCategory(prisma);
  await seedEquipmentSubCategory(prisma);
  await seedEquipment(prisma);
  await seedEquipmentSet(prisma);
  await seedCourse(prisma);
  await seedLaboratory(prisma);
  await seedDocuments(prisma);

  console.log('✅ Seeding completed');
}
