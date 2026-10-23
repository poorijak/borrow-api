import { Prisma } from '@prisma/client';
import { PrismaService } from 'prisma/prisma.service';
import { formatDateToYYYYMMDD } from './formater/format.date';

export interface BaseEquipmentItem {
  equipmentId: string;
  borrowDate: Date | string;
  returnDate: Date | string;
  quantity: number;
  equipment: any;
  createdAt?: Date | string;
}

export interface BaseEquipmentSetItem {
  borrowDate: Date | string;
  returnDate: Date | string;
  quantity: number;
  equipmentSet: {
    equipmentSetItems: {
      quantity?: number;
      equipment: { id: string; title: string; mainImage: string };
    }[];
  };
  createdAt?: Date | string;
}

interface GenerateEquipmentEntityParams<
  TEquipmentItem extends BaseEquipmentItem,
  TEquipmentSetItem extends BaseEquipmentSetItem,
> {
  prisma: PrismaService | Prisma.TransactionClient;
  equipmentItems: TEquipmentItem[];
  equipmentSetItems: TEquipmentSetItem[];
}

export const generateEquipmentEntity = async <
  TEquipmentItem extends BaseEquipmentItem = BaseEquipmentItem,
  TEquipmentSetItem extends BaseEquipmentSetItem = BaseEquipmentSetItem,
>({
  prisma,
  equipmentItems,
  equipmentSetItems,
}: GenerateEquipmentEntityParams<TEquipmentItem, TEquipmentSetItem>) => {
  const singleEqIds = equipmentItems.map((eq) => eq.equipmentId);
  const setEqIds = equipmentSetItems.flatMap((set) =>
    set.equipmentSet.equipmentSetItems.map((eq) => eq.equipment.id),
  );

  const allEquipmentIds = [...new Set([...singleEqIds, ...setEqIds])];

  if (allEquipmentIds.length === 0) {
    return {
      equipmentEntity: [],
      formattedEquipmentItems: [],
      formattedEquipmentSetItems: [],
    };
  }

  const tags = await prisma.equipmentTag.findMany({
    where: {
      equipmentId: { in: allEquipmentIds },
      status: 'available',
    },
    select: {
      id: true,
      equipmentId: true,
    },
  });

  const bookings = await prisma.equipmentBooking.findMany({
    where: {
      equipmentId: { in: allEquipmentIds },
      status: { in: ['approved', 'picked_up'] },
    },
    select: {
      equipmentTagId: true,
      equipmentId: true,
      bookingDate: true,
      returnDate: true,
    },
  });

  const getAvailableTagCount = (
    equipmentId: string,
    borrowDate: Date,
    returnDate: Date,
  ): number => {
    const busyTagIds = new Set(
      bookings
        .filter(
          (b) =>
            b.equipmentId === equipmentId &&
            b.bookingDate <= returnDate &&
            b.returnDate >= borrowDate,
        )
        .map((b) => b.equipmentTagId),
    );

    return tags.filter(
      (t) => t.equipmentId === equipmentId && !busyTagIds.has(t.id),
    ).length;
  };

  const formattedEquipmentItems = equipmentItems.map((item) => {
    const borrowDate = new Date(item.borrowDate);
    const returnDate = new Date(item.returnDate);
    const availableQty = getAvailableTagCount(
      item.equipmentId,
      borrowDate,
      returnDate,
    );
    const totalStock = tags.filter(
      (t) => t.equipmentId === item.equipmentId,
    ).length;
    return {
      ...item,
      isAvailable: availableQty >= (item.quantity || 1),
      availableQty,
      borrowDate: formatDateToYYYYMMDD(borrowDate),
      returnDate: formatDateToYYYYMMDD(returnDate),
      equipment: {
        ...item.equipment,
        totalStock,
      },
      type: 'single' as const,
    };
  });

  const formattedEquipmentSetItems = equipmentSetItems.map((item) => {
    const borrowDate = new Date(item.borrowDate);
    const returnDate = new Date(item.returnDate);
    const isAvailable = item.equipmentSet.equipmentSetItems.every((setEq) => {
      const availableQty = getAvailableTagCount(
        setEq.equipment.id,
        borrowDate,
        returnDate,
      );
      const requiredQty = (setEq.quantity || 1) * (item.quantity || 1);
      return availableQty >= requiredQty;
    });
    return {
      ...item,
      isAvailable,
      borrowDate: formatDateToYYYYMMDD(borrowDate),
      returnDate: formatDateToYYYYMMDD(returnDate),
      type: 'set' as const,
    };
  });

  const equipmentEntity = [
    ...formattedEquipmentItems,
    ...formattedEquipmentSetItems,
  ].toSorted(
    (a, b) =>
      new Date(a.createdAt ?? 0).getTime() -
      new Date(b.createdAt ?? 0).getTime(),
  );

  return {
    equipmentEntity,
    formattedEquipmentItems,
    formattedEquipmentSetItems,
  };
};
