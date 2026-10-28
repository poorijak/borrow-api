import { Prisma } from '@prisma/client';

export function overduePickupWhere(
  now = new Date(),
): Prisma.EquipmentBookingWhereInput {
  const offset = 7 * 60 * 60 * 1000;
  const local = new Date(now.getTime() + offset);
  const start = new Date(
    Date.UTC(local.getUTCFullYear(), local.getUTCMonth(), local.getUTCDate()) -
      offset,
  );
  const end = new Date(start.getTime() + 24 * 60 * 60 * 1000);
  const minutes = local.getUTCHours() * 60 + local.getUTCMinutes();
  const OR: Prisma.EquipmentBookingWhereInput[] = [
    { returnDate: { lt: start } },
  ];
  if (minutes >= 9 * 60) {
    OR.push({
      returnDate: { gte: start, lt: end },
      bookingDate: { lt: start },
    });
  }
  if (minutes >= 16 * 60 + 30) {
    OR.push({ returnDate: { gte: start, lt: end } });
  }
  return { status: 'picked_up', OR };
}
