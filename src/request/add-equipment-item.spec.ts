import {
  BadRequestException,
  ConflictException,
  NotFoundException,
} from '@nestjs/common';
import { plainToInstance } from 'class-transformer';
import { validateSync } from 'class-validator';
import { AddEquipmentItemDto } from './dto/add-equipment-item.dto';
import { RequestService } from './request.service';

describe('addEquipmentItem', () => {
  const body = {
    equipmentId: 'new',
    quantity: 2,
    borrowDate: new Date('2026-11-01'),
    returnDate: new Date('2026-11-03'),
  };
  const setup = (status = 'approved') => {
    const bookings =
      status === 'approved'
        ? [{ equipmentTagId: 'tag1' }, { equipmentTagId: 'tag2' }]
        : [];
    const tx = {
      $queryRaw: jest.fn(),
      $executeRaw: jest.fn(),
      equipmentDetail: {
        findUnique: jest.fn().mockResolvedValue({ id: 'detail', status }),
        update: jest.fn(),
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
      equipmentRequestItem: {
        findFirst: jest.fn().mockResolvedValue(null),
        create: jest.fn().mockResolvedValue({ id: 'item' }),
        findUniqueOrThrow: jest
          .fn()
          .mockResolvedValue({ id: 'item', bookings }),
      },
      equipmentTag: {
        findMany: jest.fn().mockResolvedValue([{ id: 'tag1' }, { id: 'tag2' }]),
      },
      equipmentBooking: { createMany: jest.fn() },
      borrowRequest: { update: jest.fn() },
    };
    const notifyRequestUpdated = jest.fn();
    const notifyEquipmentUpdated = jest.fn();
    const redis = { delPattern: jest.fn() };
    const service = new RequestService(
      {
        $transaction: (callback: (client: typeof tx) => unknown) =>
          callback(tx),
      } as never,
      {} as never,
      {} as never,
      { notifyRequestUpdated } as never,
      { notifyEquipmentUpdated } as never,
      {} as never,
      {} as never,
      {} as never,
      redis as never,
    );
    return { service, tx, notifyRequestUpdated, notifyEquipmentUpdated, redis };
  };

  it('creates only an item for pending staff, without touching equipment cache', async () => {
    const { service, tx, redis, notifyRequestUpdated } = setup('pending_staff');
    await service.addEquipmentItem('request', body);
    expect(tx.equipmentRequestItem.create).toHaveBeenCalledWith({
      data: { detailId: 'detail', ...body },
    });
    expect(tx.equipmentTag.findMany).not.toHaveBeenCalled();
    expect(tx.equipmentBooking.createMany).not.toHaveBeenCalled();
    expect(redis.delPattern).not.toHaveBeenCalled();
    expect(notifyRequestUpdated).toHaveBeenCalledWith('request');
  });

  it('creates approved bookings linked to the new item and checks overlap', async () => {
    const { service, tx, redis } = setup();
    await service.addEquipmentItem('request', body);
    const data = tx.equipmentBooking.createMany.mock.calls[0][0].data;
    expect(data).toHaveLength(2);
    expect(data[0]).toEqual(
      expect.objectContaining({
        requestItemId: 'item',
        detailId: 'detail',
        equipmentId: 'new',
        equipmentTagId: 'tag1',
        status: 'approved',
        bookingDate: body.borrowDate,
        returnDate: body.returnDate,
      }),
    );
    expect(tx.equipmentTag.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        take: 2,
        where: expect.objectContaining({
          equipmentBookings: {
            none: { OR: expect.arrayContaining([{ status: 'overDue' }]) },
          },
        }),
      }),
    );
    expect(tx.equipmentTag.findMany.mock.invocationCallOrder[0]).toBeLessThan(
      tx.equipmentRequestItem.create.mock.invocationCallOrder[0],
    );
    expect(redis.delPattern).not.toHaveBeenCalledWith('equipment-set:*');
  });

  it('does not create an item when stock is insufficient', async () => {
    const { service, tx, notifyRequestUpdated } = setup();
    tx.equipmentTag.findMany.mockResolvedValue([]);
    await expect(
      service.addEquipmentItem('request', body),
    ).rejects.toBeInstanceOf(ConflictException);
    expect(tx.equipmentRequestItem.create).not.toHaveBeenCalled();
    expect(tx.equipmentBooking.createMany).not.toHaveBeenCalled();
    expect(notifyRequestUpdated).not.toHaveBeenCalled();
  });

  it('rejects duplicates', async () => {
    const { service, tx } = setup();
    tx.equipmentRequestItem.findFirst.mockResolvedValue({ id: 'existing' });
    await expect(
      service.addEquipmentItem('request', body),
    ).rejects.toBeInstanceOf(ConflictException);
    expect(tx.equipmentRequestItem.create).not.toHaveBeenCalled();
  });

  it('rejects missing details and unsupported statuses', async () => {
    const { service, tx } = setup();
    tx.equipmentDetail.findUnique.mockResolvedValue(null);
    await expect(
      service.addEquipmentItem('request', body),
    ).rejects.toBeInstanceOf(NotFoundException);
    const pickedUp = setup('picked_up');
    await expect(
      pickedUp.service.addEquipmentItem('request', body),
    ).rejects.toBeInstanceOf(ConflictException);
  });

  it('rejects reversed dates before starting the transaction', async () => {
    const { service, tx } = setup();
    await expect(
      service.addEquipmentItem('request', {
        ...body,
        borrowDate: body.returnDate,
        returnDate: body.borrowDate,
      }),
    ).rejects.toBeInstanceOf(BadRequestException);
    expect(tx.$queryRaw).not.toHaveBeenCalled();
  });

  it('inherits equipment and quantity validation and transforms dates', () => {
    const dto = plainToInstance(AddEquipmentItemDto, {
      equipmentId: '123e4567-e89b-42d3-a456-426614174000',
      quantity: 2,
      borrowDate: '2026-11-01',
      returnDate: '2026-11-03',
    });
    expect(dto.borrowDate).toBeInstanceOf(Date);
    expect(validateSync(dto)).toHaveLength(0);
    dto.quantity = 0;
    expect(
      validateSync(dto).some((error) => error.property === 'quantity'),
    ).toBe(true);
  });
});
