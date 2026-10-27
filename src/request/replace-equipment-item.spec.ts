import { ConflictException, NotFoundException } from '@nestjs/common';
import { RequestService } from './request.service';

describe('replaceEquipmentItem', () => {
  const setup = (status = 'approved') => {
    const item = {
      id: 'item',
      detailId: 'detail',
      equipmentId: 'old',
      quantity: 1,
      borrowDate: new Date('2026-11-01'),
      returnDate: new Date('2026-11-03'),
      detail: { status },
      bookings:
        status === 'approved'
          ? [
              {
                id: 'booking',
                status: 'approved',
                expiresAt: new Date('2026-10-30'),
              },
            ]
          : [],
    };
    const tx = {
      $queryRaw: jest.fn(),
      $executeRaw: jest.fn(),
      equipmentRequestItem: {
        findFirst: jest
          .fn()
          .mockResolvedValueOnce(item)
          .mockResolvedValue(null),
        update: jest
          .fn()
          .mockResolvedValue({ id: 'item', equipmentId: 'new', quantity: 2 }),
      },
      equipment: {
        findUnique: jest
          .fn()
          .mockResolvedValue({
            id: 'new',
            status: 'active',
            category: { mainCategoryId: 'category' },
          }),
      },
      equipmentTag: {
        findMany: jest.fn().mockResolvedValue([{ id: 'tag1' }, { id: 'tag2' }]),
      },
      equipmentBooking: { deleteMany: jest.fn(), createMany: jest.fn() },
      equipmentDetail: { update: jest.fn() },
      borrowRequest: { update: jest.fn() },
    };
    const notify = jest.fn();
    const redis = { delPattern: jest.fn() };
    const service = new RequestService(
      {
        $transaction: (callback: (client: typeof tx) => unknown) =>
          callback(tx),
      } as never,
      {} as never,
      {} as never,
      { notifyRequestUpdated: notify } as never,
      { notifyEquipmentUpdated: jest.fn() } as never,
      { notifyEquipmentSetUpdated: jest.fn() } as never,
      {} as never,
      {} as never,
      redis as never,
    );
    return { service, tx, item, notify, redis };
  };
  const body = { equipmentId: 'new', quantity: 2 };

  it('updates pending items without allocating bookings', async () => {
    const { service, tx } = setup('pending_staff');
    await service.replaceEquipmentItem('request', 'item', body);
    expect(tx.equipmentTag.findMany).not.toHaveBeenCalled();
    expect(tx.equipmentBooking.deleteMany).not.toHaveBeenCalled();
    expect(tx.equipmentRequestItem.update).toHaveBeenCalledWith(
      expect.objectContaining({ data: body }),
    );
  });

  it('allocates before deleting, links new bookings and preserves dates and expiry', async () => {
    const { service, tx, item, notify } = setup();
    await service.replaceEquipmentItem('request', 'item', body);
    expect(tx.equipmentTag.findMany.mock.invocationCallOrder[0]).toBeLessThan(
      tx.equipmentBooking.deleteMany.mock.invocationCallOrder[0],
    );
    expect(tx.equipmentTag.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          equipmentBookings: {
            none: expect.objectContaining({ id: { notIn: ['booking'] } }),
          },
        }),
        take: 2,
      }),
    );
    expect(tx.equipmentBooking.deleteMany).toHaveBeenCalledWith({
      where: { requestItemId: 'item', detailId: 'detail', status: 'approved' },
    });
    const bookings = tx.equipmentBooking.createMany.mock.calls[0][0].data;
    expect(bookings).toHaveLength(2);
    expect(bookings[0]).toEqual(
      expect.objectContaining({
        requestItemId: 'item',
        equipmentId: 'new',
        equipmentCategoryId: 'category',
        bookingDate: item.borrowDate,
        returnDate: item.returnDate,
        expiresAt: item.bookings[0].expiresAt,
      }),
    );
    expect(notify).toHaveBeenCalledWith('request');
  });

  it('does not delete or update when available stock is insufficient', async () => {
    const { service, tx, notify } = setup();
    tx.equipmentTag.findMany.mockResolvedValue([]);
    await expect(
      service.replaceEquipmentItem('request', 'item', body),
    ).rejects.toBeInstanceOf(ConflictException);
    expect(tx.equipmentBooking.deleteMany).not.toHaveBeenCalled();
    expect(tx.equipmentRequestItem.update).not.toHaveBeenCalled();
    expect(notify).not.toHaveBeenCalled();
  });

  it('rejects unlinked legacy bookings', async () => {
    const { service, item, tx } = setup();
    item.bookings = [];
    await expect(
      service.replaceEquipmentItem('request', 'item', body),
    ).rejects.toBeInstanceOf(ConflictException);
    expect(tx.equipmentBooking.deleteMany).not.toHaveBeenCalled();
  });

  it('rejects items that have already been picked up', async () => {
    const { service } = setup('picked_up');
    await expect(
      service.replaceEquipmentItem('request', 'item', body),
    ).rejects.toBeInstanceOf(ConflictException);
  });

  it('rejects items outside the request and scopes the lookup by requestId', async () => {
    const { service, tx } = setup();
    tx.equipmentRequestItem.findFirst.mockReset().mockResolvedValue(null);
    await expect(
      service.replaceEquipmentItem('request', 'item', body),
    ).rejects.toBeInstanceOf(NotFoundException);
    expect(tx.equipmentRequestItem.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: 'item', detail: { requestId: 'request' } },
      }),
    );
  });

  it('rejects a duplicate item before changing bookings', async () => {
    const { service, tx } = setup();
    tx.equipmentRequestItem.findFirst.mockResolvedValueOnce({
      id: 'duplicate',
    });
    await expect(
      service.replaceEquipmentItem('request', 'item', body),
    ).rejects.toBeInstanceOf(ConflictException);
    expect(tx.equipmentBooking.deleteMany).not.toHaveBeenCalled();
  });
});
