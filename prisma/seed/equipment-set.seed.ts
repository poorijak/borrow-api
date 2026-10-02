import { PrismaClient } from '@prisma/client';
import { equipmentSets } from './data/equipment-set.data';

export async function seedEquipmentSet(prisma: PrismaClient) {
  console.log('🚀 Start seeding Equipment Sets...');

  for (const set of equipmentSets) {
    const createdSet = await prisma.equipmentSet.upsert({
      where: { title: set.title },
      update: {
        description: set.description,
        mainImage: set.mainImage,
        status: set.status,
      },
      create: {
        title: set.title,
        description: set.description,
        mainImage: set.mainImage,
        status: set.status,
      },
    });

    for (const item of set.items) {
      const equipment = await prisma.equipment.findUnique({
        where: { title: item.equipmentTitle },
      });

      if (!equipment) {
        console.warn(
          `⚠️ Equipment not found: "${item.equipmentTitle}" for set "${set.title}"`,
        );
        continue;
      }

      await prisma.equipmentSetItem.upsert({
        where: {
          setId_equipmentId: {
            setId: createdSet.id,
            equipmentId: equipment.id,
          },
        },
        update: {
          quantity: item.quantity,
        },
        create: {
          setId: createdSet.id,
          equipmentId: equipment.id,
          quantity: item.quantity,
        },
      });
    }

    console.log(
      `  📦 [EquipmentSet] ${createdSet.title} (${set.items.length} items) -> Image: ${createdSet.mainImage}`,
    );
  }

  console.log('✅ End seeding Equipment Sets');
}
