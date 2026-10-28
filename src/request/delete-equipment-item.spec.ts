import { ConflictException, NotFoundException } from '@nestjs/common';
import { RequestService } from './request.service';

describe('deleteEquipmentItem', () => {
  const setup = (status = 'approved') => {
    const item = {
      id: 'item',
      detailId: 'detail',
      equipmentId: 'equipment',
      quantity: 1,
      detail: { status },
      bookings:
        status === 'approved' ? [{ id: 'booking', status: 'approved' }] : [],
    };
    const tx = {
      $queryRaw: jest.fn(),
      $executeRaw: jest.fn(),
      equipmentRequestItem: {
        findFirst: jest.fn().mockResolvedValue(item),
        count: jest.fn().mockResolvedValue(2),
        delete: jest.fn(),
      },
      equipmentSetRequestItem: { count: jest.fn().mockResolvedValue(0) },
      equipmentBooking: { deleteMany: jest.fn() },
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
      {} as never,
      {} as never,
      {} as never,
      redis as never,
    );
    return { service, tx, item, notify, redis };
  };

  it('deletes a pending item without touching bookings or equipment cache', async () => {
    const { service, tx, redis } = setup('pending_staff');
    await expect(
      service.deleteEquipmentItem('request', 'item'),
    ).resolves.toEqual({ id: 'item', requestId: 'request', deleted: true });
    expect(tx.equipmentRequestItem.delete).toHaveBeenCalledWith({
      where: { id: 'item' },
    });
    expect(tx.equipmentBooking.deleteMany).not.toHaveBeenCalled();
    expect(redis.delPattern).not.toHaveBeenCalled();
  });

  it('deletes only linked approved bookings before the item', async () => {
    const { service, tx, notify, redis } = setup();
    await service.deleteEquipmentItem('request', 'item');
    expect(tx.equipmentBooking.deleteMany).toHaveBeenCalledWith({
      where: { requestItemId: 'item', detailId: 'detail', status: 'approved' },
    });
    expect(
      tx.equipmentBooking.deleteMany.mock.invocationCallOrder[0],
    ).toBeLessThan(tx.equipmentRequestItem.delete.mock.invocationCallOrder[0]);
    expect(notify).toHaveBeenCalledWith('request');
    expect(redis.delPattern).not.toHaveBeenCalledWith('equipment-set:*');
  });

  it('rejects missing items and checks ownership in the lookup', async () => {
    const { service, tx } = setup();
    tx.equipmentRequestItem.findFirst.mockResolvedValue(null);
    await expect(
      service.deleteEquipmentItem('request', 'item'),
    ).rejects.toBeInstanceOf(NotFoundException);
    expect(tx.equipmentRequestItem.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: 'item', detail: { requestId: 'request' } },
      }),
    );
  });

  it('rejects deletion after pickup', async () => {
    const { service, tx } = setup('picked_up');
    await expect(
      service.deleteEquipmentItem('request', 'item'),
    ).rejects.toBeInstanceOf(ConflictException);
    expect(tx.equipmentRequestItem.delete).not.toHaveBeenCalled();
  });

  it('rejects unlinked legacy bookings without deleting anything', async () => {
    const { service, tx, item, notify } = setup();
    item.bookings = [];
    await expect(
      service.deleteEquipmentItem('request', 'item'),
    ).rejects.toBeInstanceOf(ConflictException);
    expect(tx.equipmentBooking.deleteMany).not.toHaveBeenCalled();
    expect(tx.equipmentRequestItem.delete).not.toHaveBeenCalled();
    expect(notify).not.toHaveBeenCalled();
  });

  it('keeps the detail from becoming empty', async () => {
    const { service, tx } = setup();
    tx.equipmentRequestItem.count.mockResolvedValue(1);
    await expect(
      service.deleteEquipmentItem('request', 'item'),
    ).rejects.toBeInstanceOf(ConflictException);
    expect(tx.equipmentRequestItem.delete).not.toHaveBeenCalled();
  });

  it('allows deleting the last single item when an equipment set remains', async () => {
    const { service, tx } = setup();
    tx.equipmentRequestItem.count.mockResolvedValue(1);
    tx.equipmentSetRequestItem.count.mockResolvedValue(1);
    await expect(
      service.deleteEquipmentItem('request', 'item'),
    ).resolves.toHaveProperty('deleted', true);
  });
});
