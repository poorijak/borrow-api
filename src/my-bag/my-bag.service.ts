import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { AddToBagDto } from './dto/create-my-bag.dto';
import { PrismaService } from 'prisma/prisma.service';
import { UserService } from 'src/user/user.service';
import { Prisma, TimeSlot } from '@prisma/client';
import { formatDateToYYYYMMDD } from 'src/common/libs/formater/format.date';
import { LaboratoryService } from 'src/laboratory/laboratory.service';
import { EquipmentService } from 'src/equipment/equipment.service';
import { MyBagGateway } from './my-bag.gateway';
import { BorrowBagEntity } from './entities/bag.entity';

type BagItemType = 'equipment' | 'lab' | 'equipmentSet';

@Injectable()
export class MyBagService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly userService: UserService,
    private readonly labService: LaboratoryService,
    private readonly equipmentService: EquipmentService,
    private readonly bagGateway: MyBagGateway,
  ) {}

  async getMyBag(userId: string) {
    const bag = await this.prisma.borrowBag.upsert({
      where: { userId },
      create: { userId },
      update: {},
      select: { id: true },
    });

    return await this.syncBagTotals(bag.id);
  }

  async addtoBag(userId: string, data: AddToBagDto) {
    const targetUserId = data.userId ?? userId;
    const { labId, equipmentId, startDate, endDate, slot, equipmentSetId } =
      data;
    const user = await this.userService.findOne({ id: targetUserId });

    if (!user) {
      throw new BadRequestException('ไม่พบผู้ใช้');
    }
    const myBag = await this.getMyBag(user.id);

    if (!myBag) {
      throw new NotFoundException('ไม่พบกระเป๋าของผู้ใช้');
    }

    if (equipmentSetId) {
      if (!startDate || !endDate) {
        throw new BadRequestException('กรุณาระบุวันที่เริ่มใช้งานกับวันที่คืน');
      }

      await this.createEquipmentSet(
        myBag,
        myBag!.id,
        equipmentSetId,
        startDate,
        endDate,
      );
    }
    if (equipmentId) {
      if (!startDate || !endDate) {
        throw new BadRequestException('กรุณาระบุวันที่เริ่มใช้งานกับวันที่คืน');
      }
      await this.upsertEquipmentItem(
        myBag,
        myBag!.id,
        equipmentId,
        startDate,
        endDate,
      );
    }

    if (labId) {
      if (!slot || !startDate) {
        throw new BadRequestException(
          'กรุณาระบุวันที่และช่วงเวลาสำหรับจองห้องแล็บ',
        );
      }

      const existingLab = await this.prisma.borrowBag.findUnique({
        where: { id: myBag?.id },
        select: {
          labItems: { where: { labId } },
        },
      });

      if (existingLab?.labItems.length) {
        throw new BadRequestException('มีห้องนี้อยู่ในกระเป๋าแล้ว');
      }

      try {
        const conflic = await this.labService.checkBusyLab(
          labId,
          startDate,
          slot,
        );

        if (conflic) {
          throw new BadRequestException('ห้องปฏิบัติการนี้ถูกจองไปแล้ว');
        }

        const utcDate = new Date(startDate);
        utcDate.setUTCHours(0, 0, 0, 0);

        await this.upsertLabItem(myBag!.id, labId, utcDate, slot);
      } catch (error) {
        if (
          error instanceof Prisma.PrismaClientKnownRequestError &&
          error.code === 'P2002'
        ) {
          throw new BadRequestException('ห้องปฏิบัติการนี้ถูกจองไปแล้ว');
        }

        throw error;
      }
    }

    this.bagGateway.notifyBagUpdated(targetUserId);

    return this.getMyBag(targetUserId);
  }

  async syncBagTotals(bagId: string) {
    const bag = await this.prisma.borrowBag.findUnique({
      where: { id: bagId },
      include: {
        equipmentItems: true,
        labItems: true,
        equipmentSetItems: true,
      },
    });

    if (!bag) return;

    const equimpentItemSum = bag.equipmentItems.reduce(
      (sum, item) => sum + item.itemCount,
      0,
    );

    const equipmentSetCount = bag.equipmentSetItems.length;

    const totalQty = equimpentItemSum + bag.labItems.length + equipmentSetCount;

    const totalItemCount =
      bag.labItems.length + bag.equipmentItems.length + equipmentSetCount;

    const updateBag = await this.prisma.borrowBag.update({
      where: { id: bagId },
      data: {
        totalQty,
        itemCount: totalItemCount,
      },
      include: {
        equipmentItems: {
          orderBy: { createdAt: 'asc' },
          select: {
            id: true,
            itemCount: true,
            bagId: true,
            equipmentId: true,
            isSelected: true,
            borrowDate: true,
            returnDate: true,
            createdAt: true,
            equipment: {
              select: {
                id: true,
                mainImage: true,
                title: true,
                subCategoryId: true,
              },
            },
          },
        },
        equipmentSetItems: {
          orderBy: { createdAt: 'asc' },
          select: {
            id: true,
            itemCount: true,
            bagId: true,
            equipmentSetId: true,
            isSelected: true,
            borrowDate: true,
            returnDate: true,
            createdAt: true,
            equipmentSet: {
              select: {
                id: true,
                title: true,
                description: true,
                mainImage: true,
                equipmentSetItems: {
                  select: {
                    id: true,
                    quantity: true,
                    equipment: {
                      select: {
                        id: true,
                        title: true,
                        mainImage: true,
                      },
                    },
                  },
                },
              },
            },
          },
        },
        labItems: {
          orderBy: { createdAt: 'asc' },
          select: {
            id: true,
            bagId: true,
            labId: true,
            date: true,
            slot: true,
            createdAt: true,
            isSelected: true,
            laboratory: {
              select: {
                id: true,
                name: true,
                labCode: true,
                image: true,
              },
            },
          },
        },
      },
    });

    const formattedLabItems = await Promise.all(
      updateBag.labItems.map(async (item) => {
        const isBusy = await this.labService.checkBusyLab(
          item.labId,
          item.date,
          item.slot,
        );
        return {
          ...item,
          date: formatDateToYYYYMMDD(item.date),
          status: isBusy ? true : false,
        };
      }),
    );

    const formattedEquipmentItems = await Promise.all(
      updateBag.equipmentItems.map(async (item) => {
        const totalStock = await this.equipmentService.getTotalStock(
          item.equipmentId,
        );
        return {
          ...item,
          borrowDate: formatDateToYYYYMMDD(item.borrowDate),
          returnDate: formatDateToYYYYMMDD(item.returnDate),
          equipment: {
            ...item.equipment,
            totalStock,
          },
          type: 'single',
        };
      }),
    );

    const formattedEquipmentSetItems = await Promise.all(
      updateBag.equipmentSetItems.map(async (item) => {
        const equipmentIds = item.equipmentSet.equipmentSetItems.map(
          (setEq) => setEq.equipment.id,
        );

        const conflictBookings = await this.prisma.equipmentBooking.findMany({
          where: {
            equipmentId: { in: equipmentIds },
            status: { in: ['approved', 'picked_up'] },
            bookingDate: { lte: item.returnDate },
            returnDate: { gte: item.borrowDate },
          },
          select: { equipmentTagId: true },
        });

        const busyTagIds = new Set(
          conflictBookings.map((b) => b.equipmentTagId),
        );

        const tags = await this.prisma.equipmentTag.findMany({
          where: {
            equipmentId: { in: equipmentIds },
            status: 'available',
          },
          select: { id: true, equipmentId: true },
        });

        const freeTagsByEquipment = new Map<string, number>();
        for (const tag of tags) {
          if (!busyTagIds.has(tag.id)) {
            freeTagsByEquipment.set(
              tag.equipmentId,
              (freeTagsByEquipment.get(tag.equipmentId) || 0) + 1,
            );
          }
        }

        const isAvailable = item.equipmentSet.equipmentSetItems.every(
          (setEq) =>
            (freeTagsByEquipment.get(setEq.equipment.id) || 0) >=
            setEq.quantity,
        );

        return {
          ...item,
          isAvailable,
          borrowDate: formatDateToYYYYMMDD(item.borrowDate),
          returnDate: formatDateToYYYYMMDD(item.returnDate),
          type: 'set',
        };
      }),
    );

    const equipmentEntity = [
      ...formattedEquipmentItems,
      ...formattedEquipmentSetItems,
    ].toSorted((a, b) => a.createdAt.getTime() - b.createdAt.getTime());

    const { equipmentItems, equipmentSetItems, ...bagData } = updateBag;

    return {
      ...bagData,
      equipmentCount: equimpentItemSum + equipmentSetCount,
      equipmentEntity,
      labItems: formattedLabItems,
    };
  }

  async createEquipmentSet(
    bag: BorrowBagEntity,
    bagId: string,
    equipmentSetId: string,
    borrowDate: Date,
    returnDate: Date,
  ) {
    const existingSet = await this.prisma.equipmentSet.findUnique({
      where: {
        id: equipmentSetId,
        status: 'active',
      },
      include: {
        equipmentSetItems: {
          include: {
            equipment: {
              include: {
                equipmentTags: true,
              },
            },
          },
        },
      },
    });

    if (!existingSet) {
      throw new NotFoundException('ไม่พบเซ็ตอุปกรณ์นี้');
    }

    const existingItem = await this.prisma.bagEquipmentSetItem.findFirst({
      where: {
        bagId,
        equipmentSetId: existingSet.id,
      },
    });

    if (existingItem) {
      throw new BadRequestException('มีเซ็ตอุปกรณ์นี้อยู่ในกระเป๋าแล้ว');
    }

    const equipmentIds = existingSet.equipmentSetItems.map(
      (item) => item.equipmentId,
    );

    const newBorrowDate = new Date(borrowDate);
    const newReturnDate = new Date(returnDate);

    const overlapEquipmentIdsInBag = new Set(
      bag.equipmentEntity
        .filter((item) => {
          const itemBorrow = new Date(item.borrowDate);
          const itemReturn = new Date(item.returnDate);

          return itemBorrow <= newReturnDate && itemReturn >= newBorrowDate;
        })
        .flatMap((item) => {
          if ('equipmentId' in item) {
            return [item.equipmentId];
          }
          return item.equipmentSet.equipmentSetItems.map(
            (set) => set.equipment.id,
          );
        }),
    );

    const duplicateItem = existingSet.equipmentSetItems.find((item) =>
      overlapEquipmentIdsInBag.has(item.equipmentId),
    );

    if (duplicateItem) {
      throw new BadRequestException(
        `ไม่สามารถเพิ่มเซ็ตนี้ได้ เนื่องจากอุปกรณ์ "${duplicateItem.equipment.title}" มีอยู่ในกระเป๋าแล้วในช่วงเวลาที่เลือก`,
      );
    }

    const conflictBookings = await this.prisma.equipmentBooking.findMany({
      where: {
        equipmentId: { in: equipmentIds },
        status: { in: ['approved', 'picked_up'] },
        bookingDate: { lte: returnDate },
        returnDate: { gte: borrowDate },
      },
      select: { equipmentTagId: true },
    });

    const busyTagIds = new Set(conflictBookings.map((b) => b.equipmentTagId));

    for (const item of existingSet.equipmentSetItems) {
      const availableTagCount = item.equipment.equipmentTags.filter(
        (tag) => tag.status === 'available' && !busyTagIds.has(tag.id),
      ).length;

      if (availableTagCount < item.quantity) {
        throw new BadRequestException(
          `อุปกรณ์ "${item.equipment.title}" ในเซ็ตมีไม่เพียงพอในช่วงเวลาที่เลือก`,
        );
      }
    }

    return await this.prisma.bagEquipmentSetItem.create({
      data: {
        bagId,
        equipmentSetId: existingSet.id,
        borrowDate,
        returnDate,
        isSelected: false,
      },
    });
  }

  async upsertEquipmentItem(
    bag: BorrowBagEntity,
    bagId: string,
    equipmentId: string,
    borrowDate: Date,
    returnDate: Date,
  ) {
    const existingEquipment = await this.prisma.equipment.findUnique({
      where: { id: equipmentId },
    });

    if (!existingEquipment) {
      throw new NotFoundException('ไม่พบอุปกรณ์นี้ในระบบ');
    }

    const totalStock = await this.equipmentService.getTotalStock(equipmentId);

    const newBorrowDate = new Date(borrowDate);
    const newReturnDate = new Date(returnDate);

    const overlapEquipmentIdsInBag = new Set(
      bag.equipmentEntity
        .filter((item) => {
          const itemBorrow = new Date(item.borrowDate);
          const itemReturn = new Date(item.returnDate);

          return itemBorrow <= newReturnDate && itemReturn >= newBorrowDate;
        })
        .flatMap((item) => {
          if ('equipmentSet' in item) {
            return item.equipmentSet.equipmentSetItems.map(
              (s) => s.equipment.id,
            );
          }

          return [];
        }),
    );

    if (overlapEquipmentIdsInBag.has(equipmentId)) {
      throw new BadRequestException(
        `ไม่สามารถเพิ่มอุปกรณ์ "${existingEquipment.title}" ได้ เนื่องจากมีอุปกรณ์นี้อยู่ในเซ็ตที่คุณเลือกแล้วในช่วงเวลาดังกล่าว`,
      );
    }

    const currentItem = await this.prisma.bagEquipmentItem.findFirst({
      where: {
        equipmentId,
        bagId,
        borrowDate,
        returnDate,
      },
    });

    const currentCount = currentItem?.itemCount || 0;

    if (currentCount + 1 > totalStock) {
      throw new BadRequestException(
        `อุปกรณ์ในสต็อกไม่เพียงพอ (คงเหลือ ${totalStock})`,
      );
    }

    return await this.prisma.bagEquipmentItem.upsert({
      where: {
        bagId_equipmentId_borrowDate_returnDate: {
          bagId,
          equipmentId,
          borrowDate,
          returnDate,
        },
      },
      update: { itemCount: { increment: 1 } },
      create: {
        equipmentId,
        bagId,
        isSelected: false,
        borrowDate,
        returnDate,
        itemCount: 1,
      },
    });
  }

  async upsertLabItem(
    bagId: string,
    labId: string,
    date: Date,
    slot: TimeSlot,
  ) {
    return await this.prisma.bagLabItem.upsert({
      where: {
        labId_bagId_date_slot: {
          bagId,
          labId,
          date,
          slot,
        },
      },
      update: {
        isSelected: false,
      },
      create: {
        labId,
        bagId,
        date,
        slot,
        isSelected: false,
      },
    });
  }

  async updateBagItem(equipmentItemId: string, action: 'inc' | 'dec') {
    const existingItem = await this.prisma.bagEquipmentItem.findUnique({
      where: { id: equipmentItemId },
      include: { equipment: true },
    });

    if (!existingItem) {
      throw new Error('ไม่พบของในกระเป๋า');
    }

    if (action === 'inc') {
      const currentCount = existingItem.itemCount || 0;
      const totalStock = await this.equipmentService.getTotalStock(
        existingItem.equipmentId,
      );

      if (currentCount + 1 > totalStock) {
        throw new BadRequestException(
          `อุปกรณ์ในสต็อกไม่เพียงพอ (คงเหลือ ${totalStock})`,
        );
      }
    }

    if (action === 'dec') {
      if (existingItem.itemCount <= 1) {
        throw new BadRequestException('จำนวนอุปกรณ์ในกระเป๋าต้องไม่น้อยกว่า 1');
      }
    }

    await this.prisma.bagEquipmentItem.update({
      where: { id: existingItem.id },
      data: {
        itemCount: {
          [action === 'inc' ? 'increment' : 'decrement']: 1,
        },
      },
    });

    const updatedBag = await this.syncBagTotals(existingItem.bagId);

    const bag = await this.prisma.borrowBag.findUnique({
      where: { id: existingItem.bagId },
      select: { userId: true },
    });
    if (bag) this.bagGateway.notifyBagUpdated(bag.userId);

    return { status: 'success', bag: updatedBag };
  }

  async deleteBagItem(itemId: string, type: BagItemType) {
    if (type === 'lab') {
      const labItem = await this.prisma.bagLabItem.delete({
        where: { id: itemId },
        include: { borrowBag: { select: { userId: true, id: true } } },
      });
      if (labItem.borrowBag) {
        await this.syncBagTotals(labItem.borrowBag.id);
        this.bagGateway.notifyBagUpdated(labItem.borrowBag.userId);
      }
      return labItem;
    }

    if (type === 'equipmentSet') {
      const setItem = await this.prisma.bagEquipmentSetItem.delete({
        where: { id: itemId },
        include: { bag: { select: { userId: true, id: true } } },
      });
      if (setItem.bag) {
        await this.syncBagTotals(setItem.bag.id);
        this.bagGateway.notifyBagUpdated(setItem.bag.userId);
      }
      return setItem;
    }

    const equipmentItem = await this.prisma.bagEquipmentItem.delete({
      where: { id: itemId },
      include: { bag: { select: { userId: true, id: true } } },
    });
    if (equipmentItem.bag) {
      await this.syncBagTotals(equipmentItem.bag.id);
      this.bagGateway.notifyBagUpdated(equipmentItem.bag.userId);
    }
    return equipmentItem;
  }

  async selectedBagItem(itemId: string, type: BagItemType) {
    if (type === 'equipment') {
      const item = await this.prisma.bagEquipmentItem.findUnique({
        where: { id: itemId },
        select: { id: true, isSelected: true },
      });

      if (!item) {
        throw new NotFoundException('ไม่พบรายการนี้ในกระเป๋า');
      }

      return this.prisma.bagEquipmentItem.update({
        where: { id: item.id },
        data: { isSelected: !item.isSelected },
      });
    }

    if (type === 'lab') {
      const item = await this.prisma.bagLabItem.findUnique({
        where: { id: itemId },
        select: { id: true, isSelected: true },
      });

      if (!item) {
        throw new NotFoundException('ไม่พบรายการนี้ในกระเป๋า');
      }

      return this.prisma.bagLabItem.update({
        where: { id: item.id },
        data: { isSelected: !item.isSelected },
      });
    }

    if (type === 'equipmentSet') {
      const item = await this.prisma.bagEquipmentSetItem.findUnique({
        where: { id: itemId },
        select: { id: true, isSelected: true },
      });

      if (!item) {
        throw new NotFoundException('ไม่พบรายการนี้ในกระเป๋า');
      }

      return this.prisma.bagEquipmentSetItem.update({
        where: { id: item.id },
        data: { isSelected: !item.isSelected },
      });
    }

    throw new BadRequestException('ประเภทไม่ถูกต้อง');
  }

  async selectAllBagItem(bagId: string, type: BagItemType) {
    const borrowBag = await this.prisma.borrowBag.findUnique({
      where: { id: bagId },
      include: {
        labItems: {
          select: {
            isSelected: true,
          },
        },
        equipmentItems: {
          select: {
            isSelected: true,
          },
        },
        equipmentSetItems: {
          select: {
            isSelected: true,
          },
        },
      },
    });

    if (!borrowBag) {
      throw new NotFoundException('ไม่พบกระเป๋านี้');
    }

    if (type === 'equipment') {
      const allEquipmentSelected =
        borrowBag.equipmentItems.every((item) => item.isSelected) ?? true;

      const allEquipmentSetSelected =
        borrowBag.equipmentSetItems.every((set) => set.isSelected) ?? true;

      const isAllSelected = allEquipmentSelected && allEquipmentSetSelected;
      const nextState = !isAllSelected;

      const updated = await this.prisma.$transaction([
        this.prisma.bagEquipmentItem.updateMany({
          where: { bagId: bagId },
          data: {
            isSelected: nextState,
          },
        }),

        this.prisma.bagEquipmentSetItem.updateMany({
          where: { bagId: bagId },
          data: {
            isSelected: nextState,
          },
        }),
      ]);

      this.bagGateway.notifyBagUpdated(borrowBag.userId);

      return {
        message: 'equipment and equipmentSet update success',
        data: updated,
      };
    }

    if (type === 'lab') {
      const items = await this.prisma.bagLabItem.findMany({
        where: { bagId },
        select: { id: true, isSelected: true },
      });

      const allSelected = items.every((item) => item.isSelected);

      await this.prisma.bagLabItem.updateMany({
        where: { bagId: borrowBag.id },
        data: {
          isSelected: !allSelected,
        },
      });

      this.bagGateway.notifyBagUpdated(borrowBag.userId);

      return { message: 'lab update success' };
    }

    if (type === 'equipmentSet') {
      const items = await this.prisma.bagEquipmentSetItem.findMany({
        where: { bagId },
        select: { id: true, isSelected: true },
      });

      const allSelected = items.every((item) => item.isSelected);

      await this.prisma.bagEquipmentSetItem.updateMany({
        where: { bagId: borrowBag.id },
        data: {
          isSelected: !allSelected,
        },
      });

      this.bagGateway.notifyBagUpdated(borrowBag.userId);

      return { message: 'equipment set update success' };
    }
  }
}
