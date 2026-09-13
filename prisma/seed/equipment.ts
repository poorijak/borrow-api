import { ActiveStatus, PrismaClient } from '@prisma/client';
import { equipments } from './data/equipment.data';

export const seedEquipment = async (prisma: PrismaClient) => {
  const seeds = equipments.map(async (equipment) => {
    const subCategory = await prisma.equipmentSubCategory.findUnique({
      where: { code: equipment.subCategoryCode },
    });

    if (!subCategory) {
      console.error(
        `SubCategory with code ${equipment.subCategoryCode} not found for ${equipment.title}`,
      );
      return;
    }

    const createdEquipment = await prisma.equipment.upsert({
      where: {
        title: equipment.title,
      },
      update: {
        mainImage: equipment.mainImage,
        description: equipment.description,
        status: equipment.status,
        subCategoryId: subCategory.id,
      },
      create: {
        title: equipment.title,
        mainImage: equipment.mainImage,
        description: equipment.description,
        status: equipment.status || ActiveStatus.active,
        subCategoryId: subCategory.id,
      },
    });

    if (equipment.totalStock && equipment.totalStock > 0) {
      const tagName = equipment.tagName || equipment.title;
      const tagData = Array.from({ length: equipment.totalStock }).map(
        (_, index) => ({
          equipmentId: createdEquipment.id,
          tagCode: `${tagName.replace(/\s+/g, '').toUpperCase()}#${index + 1}`,
          status: 'available' as const,
        }),
      );

      await prisma.equipmentTag.createMany({
        data: tagData,
        skipDuplicates: true,
      });
    }

    return createdEquipment;
  });

  await Promise.all(seeds);
};
