import { overduePickupWhere } from '../common/libs/equipment-overdue';
import { EquipmentService } from './equipment.service';

describe('equipment overdue bookings', () => {
  it('keeps today valid before 09:00 Thailand time', () => {
    expect(overduePickupWhere(new Date('2026-10-28T01:59:00Z'))).toEqual({
      status: 'picked_up',
      OR: [{ returnDate: { lt: new Date('2026-10-27T17:00:00Z') } }],
    });
  });

  it('marks overnight loans at 09:00 but keeps same-day loans valid', () => {
    const where = overduePickupWhere(new Date('2026-10-28T02:00:00Z'));
    expect(where.OR).toHaveLength(2);
    expect(where.OR?.[1]).toEqual({
      returnDate: {
        gte: new Date('2026-10-27T17:00:00Z'),
        lt: new Date('2026-10-28T17:00:00Z'),
      },
      bookingDate: { lt: new Date('2026-10-27T17:00:00Z') },
    });
  });

  it('marks same-day loans at 16:30 Thailand time', () => {
    expect(
      overduePickupWhere(new Date('2026-10-28T09:29:00Z')).OR,
    ).toHaveLength(2);
    expect(
      overduePickupWhere(new Date('2026-10-28T09:30:00Z')).OR,
    ).toHaveLength(3);
  });

  const setup = () => {
    const tx = {
      equipmentBooking: {
        updateMany: jest.fn().mockResolvedValue({ count: 2 }),
      },
      equipmentDetail: {
        updateMany: jest.fn().mockResolvedValue({ count: 1 }),
      },
    };
    const prisma = {
      $transaction: jest.fn(async (callback) => callback(tx)),
      equipmentBooking: { findMany: jest.fn().mockResolvedValue([]) },
    };
    const redis = { delPattern: jest.fn().mockResolvedValue(undefined) };
    const gateway = { notifyEquipmentUpdated: jest.fn() };
    const service = new EquipmentService(
      prisma as never,
      {} as never,
      redis as never,
      gateway as never,
    );
    return { service, prisma, tx, redis, gateway };
  };

  it('blocks overdue bookings even outside the requested dates', async () => {
    const { service, prisma } = setup();
    const query = {
      bookingDate: new Date('2026-10-11'),
      returnDate: new Date('2026-10-20'),
    };
    await service.getConflictEquipment('category', query);
    expect(prisma.equipmentBooking.findMany).toHaveBeenCalledWith({
      where: {
        equipment: { category: { mainCategoryId: 'category' } },
        OR: [
          {
            status: { in: ['approved', 'picked_up'] },
            bookingDate: { lte: query.returnDate },
            returnDate: { gte: query.bookingDate },
          },
          { status: 'overDue' },
          overduePickupWhere(),
        ],
      },
      select: { equipmentTagId: true },
    });
  });

  it('marks only overdue pickups and updates their detail status', async () => {
    const { service, tx, redis, gateway } = setup();
    await service.markOverdueBookings();
    expect(tx.equipmentBooking.updateMany).toHaveBeenCalledWith({
      where: overduePickupWhere(),
      data: { status: 'overDue' },
    });
    expect(tx.equipmentDetail.updateMany).toHaveBeenCalledWith({
      where: {
        status: 'picked_up',
        equipmentBookings: { some: { status: 'overDue' } },
      },
      data: { status: 'overDue' },
    });
    expect(redis.delPattern).toHaveBeenCalledWith('equipment:*');
    expect(gateway.notifyEquipmentUpdated).toHaveBeenCalled();
  });

  it('does not notify when no bookings changed', async () => {
    const { service, tx, gateway } = setup();
    tx.equipmentBooking.updateMany.mockResolvedValue({ count: 0 });
    await service.markOverdueBookings();
    expect(gateway.notifyEquipmentUpdated).not.toHaveBeenCalled();
  });
});
