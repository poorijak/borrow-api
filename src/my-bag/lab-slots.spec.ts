import { BadRequestException } from '@nestjs/common';
import { MyBagService } from './my-bag.service';
import { LaboratoryService } from '@/laboratory/laboratory.service';

describe('multiple laboratory slots', () => {
  const setup = () => {
    const tx = {
      $queryRaw: jest.fn(),
      bagLabItem: {
        findFirst: jest.fn().mockResolvedValue(null),
        createMany: jest.fn(),
      },
    };
    const prisma = { $transaction: jest.fn((fn) => fn(tx)) };
    const lab = { checkBusyLab: jest.fn().mockResolvedValue(null) };
    const service = new MyBagService(
      prisma as never,
      { findOne: jest.fn().mockResolvedValue({ id: 'user' }) } as never,
      lab as never,
      {} as never,
      { notifyBagUpdated: jest.fn() } as never,
    );
    jest.spyOn(service, 'getMyBag').mockResolvedValue({ id: 'bag' } as never);
    return { service, tx, lab };
  };
  it('adds both slots together', async () => {
    const { service, tx, lab } = setup();
    const date = new Date('2026-12-01T00:00:00Z');
    await service.addtoBag('user', {
      labId: 'lab',
      startDate: date,
      slots: ['morning', 'afternoon'],
    });
    expect(lab.checkBusyLab).toHaveBeenCalledWith('lab', date, [
      'morning',
      'afternoon',
    ]);
    expect(tx.bagLabItem.createMany).toHaveBeenCalledWith({
      data: [
        {
          bagId: 'bag',
          labId: 'lab',
          date,
          slot: 'morning',
          isSelected: false,
        },
        {
          bagId: 'bag',
          labId: 'lab',
          date,
          slot: 'afternoon',
          isSelected: false,
        },
      ],
    });
  });
  it('adds neither slot if one is busy', async () => {
    const { service, tx, lab } = setup();
    lab.checkBusyLab.mockResolvedValue({ id: 'busy' } as never);
    await expect(
      service.addtoBag('user', {
        labId: 'lab',
        startDate: new Date(),
        slots: ['morning', 'afternoon'],
      }),
    ).rejects.toBeInstanceOf(BadRequestException);
    expect(tx.bagLabItem.createMany).not.toHaveBeenCalled();
  });
  it('shows two slots for one lab and date as full_day', async () => {
    const date = new Date('2026-12-01T00:00:00Z');
    const labItems = ['morning', 'afternoon'].map((slot, index) => ({
      id: String(index),
      bagId: 'bag',
      labId: 'lab',
      date,
      slot,
      createdAt: date,
      isSelected: false,
      laboratory: { id: 'lab' },
    }));
    const prisma = {
      borrowBag: {
        findUnique: jest
          .fn()
          .mockResolvedValue({
            equipmentItems: [],
            equipmentSetItems: [],
            labItems,
          }),
        update: jest
          .fn()
          .mockResolvedValue({
            id: 'bag',
            equipmentItems: [],
            equipmentSetItems: [],
            labItems,
          }),
      },
    };
    const service = new MyBagService(
      prisma as never,
      {} as never,
      { checkBusyLab: jest.fn().mockResolvedValue(null) } as never,
      {} as never,
      {} as never,
    );
    const result = await service.syncBagTotals('bag');
    expect(result?.labItems).toEqual([
      expect.objectContaining({
        id: '0',
        slot: 'full_day',
        date: '2026-12-01',
      }),
    ]);
  });
  it('checks legacy full-day bookings when requesting either or both slots', async () => {
    const findFirst = jest.fn().mockResolvedValue(null);
    const service = new LaboratoryService(
      { labBooking: { findFirst } } as never,
      {} as never,
      {} as never,
      {} as never,
    );
    await service.checkBusyLab('lab', new Date(), ['morning', 'afternoon']);
    expect(findFirst).toHaveBeenCalledWith({
      where: expect.objectContaining({
        slot: { in: ['morning', 'afternoon', 'full_day'] },
      }),
    });
  });
  it('counts only two slots and blocks both for a legacy full-day booking', async () => {
    const service = new LaboratoryService(
      {
        laboratory: {
          findUnique: jest.fn().mockResolvedValue({
            labBookings: [
              {
                bookingDate: new Date('2026-12-01T00:00:00Z'),
                slot: 'full_day',
              },
            ],
          }),
        },
      } as never,
      {} as never,
      {} as never,
      {} as never,
    );
    const result = await service.getMonthlyLaboratoryAvailable(
      'lab',
      '2026-12',
    );
    expect(result.days[0]).toEqual({
      date: '2026-12-01',
      availableSlots: [],
      availableQty: 0,
    });
    expect(result.days[1].availableQty).toBe(2);
  });
});
