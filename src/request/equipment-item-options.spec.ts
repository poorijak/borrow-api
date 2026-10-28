import { ConflictException, NotFoundException } from '@nestjs/common';
import { RequestService } from './request.service';

describe('equipment item options', () => {
  const query = {
    borrowDate: new Date('2026-11-01'),
    endDate: new Date('2026-11-03'),
  };
  const setup = () => {
    const prisma = {
      equipmentDetail: {
        findUnique: jest.fn().mockResolvedValue({ status: 'approved' }),
      },
      equipmentRequestItem: {
        findFirst: jest
          .fn()
          .mockResolvedValue({ detail: { status: 'pending_staff' } }),
      },
    };
    const getTagAvailability = jest
      .fn()
      .mockResolvedValue({ data: [], meta: { totalCount: 0 } });
    const service = new RequestService(
      prisma as never,
      {} as never,
      {} as never,
      {} as never,
      {} as never,
      {} as never,
      {} as never,
      { getTagAvailability } as never,
      {} as never,
    );
    return { service, prisma, getTagAvailability };
  };

  it('loads creation options from the detail without an item ID', async () => {
    const { service, prisma, getTagAvailability } = setup();
    await service.getEquipmentReplacementOptions('request', undefined, query);
    expect(prisma.equipmentDetail.findUnique).toHaveBeenCalledWith({
      where: { requestId: 'request' },
      select: { status: true },
    });
    expect(prisma.equipmentRequestItem.findFirst).not.toHaveBeenCalled();
    expect(getTagAvailability).toHaveBeenCalledWith(query);
  });

  it('keeps ownership checks when editing an existing item', async () => {
    const { service, prisma } = setup();
    prisma.equipmentRequestItem.findFirst.mockResolvedValue(null);
    await expect(
      service.getEquipmentReplacementOptions('request', 'other-item', query),
    ).rejects.toBeInstanceOf(NotFoundException);
    expect(prisma.equipmentDetail.findUnique).not.toHaveBeenCalled();
  });

  it('rejects creation options after pickup', async () => {
    const { service, prisma, getTagAvailability } = setup();
    prisma.equipmentDetail.findUnique.mockResolvedValue({
      status: 'picked_up',
    });
    await expect(
      service.getEquipmentReplacementOptions('request', undefined, query),
    ).rejects.toBeInstanceOf(ConflictException);
    expect(getTagAvailability).not.toHaveBeenCalled();
  });
});
