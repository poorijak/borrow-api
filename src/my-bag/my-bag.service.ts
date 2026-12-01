import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { type AddEquipmentSetItemsToBagDto } from './dto/add-equipment-set-items-to-bag.dto';
import { type AddToBagDto } from './dto/add-to-bag.dto';
import { PrismaService } from 'prisma/prisma.service';
import { UserService } from 'src/user/user.service';
import { Prisma, TimeSlot } from '@prisma/client';
import { formatDateToYYYYMMDD } from 'src/common/libs/formater/format.date';
import { LaboratoryService } from 'src/laboratory/laboratory.service';
import { EquipmentService } from 'src/equipment/equipment.service';
import { MyBagGateway } from './my-bag.gateway';
import { BorrowBagEntity } from './entities/bag.entity';
import { generateEquipmentEntity } from '@/common/libs/generateEquipmentEntity';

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
        myBag.id,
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
        myBag.id,
        equipmentId,
        startDate,
        endDate,
      );
    }

    if (labId) {
      if ((!slot && !data.slots?.length) || !startDate) {
        throw new BadRequestException(
          'กรุณาระบุวันที่และช่วงเวลาสำหรับจองห้องแล็บ',
        );
      }

      if (data.slots && slot) {
        throw new BadRequestException('ระบุ slots หรือ slot อย่างใดอย่างหนึ่ง');
      }
      const slots: TimeSlot[] =
        data.slots ??
        (slot === 'full_day' ? ['morning', 'afternoon'] : [slot!]);
      try {
        await this.prisma.$transaction(async (tx) => {
          await tx.$queryRaw(
            Prisma.sql`SELECT id FROM "BorrowBag" WHERE id = ${myBag.id} FOR UPDATE`,
          );
          const existing = await tx.bagLabItem.findFirst({
            where: {
              bagId: myBag.id,
              labId,
              date: startDate,
              slot: { in: [...slots, 'full_day'] },
            },
          });
          if (existing)
            throw new BadRequestException(
              'มีห้องและช่วงเวลานี้อยู่ในกระเป๋าแล้ว',
            );
          const conflict = await this.labService.checkBusyLab(
            labId,
            startDate,
            slots,
          );
          if (conflict)
            throw new BadRequestException('ห้องปฏิบัติการนี้ถูกจองไปแล้ว');
          await tx.bagLabItem.createMany({
            data: slots.map((selectedSlot) => ({
              bagId: myBag.id,
              labId,
              date: startDate,
              slot: selectedSlot,
              isSelected: false,
            })),
          });
        });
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

  async addEquipmentSetItemsToBag(
    body: AddEquipmentSetItemsToBagDto,
    userId: string,
  ) {
    const targetUserId = body.userId ?? userId;
    const user = await this.userService.findOne({ id: targetUserId });

    if (!user) {
      throw new BadRequestException('ไม่พบผู้ใช้');
    }

    const myBag = await this.getMyBag(user.id);

    if (!myBag) {
      throw new NotFoundException('ไม่พบกระเป๋าของผู้ใช้');
    }

    const equipmentSet = await this.prisma.equipmentSet.findUnique({
      where: {
        id: body.equipmentSetId,
      },
      select: {
        equipmentSetItems: {
          select: {
            equipmentId: true,
            quantity: true,
          },
        },
      },
    });

    if (!equipmentSet) {
      throw new BadRequestException('ไม่พบเซ็ตอุปกรณ์นี้');
    }

    const equipmentSetItemsMap = new Map(
      equipmentSet.equipmentSetItems.map((item) => [item.equipmentId, item]),
    );
    const equipmentIds = [...equipmentSetItemsMap.keys()];
    const borrowDate = body.startDate;
    const returnDate = body.endDate;
    const borrowDateStr = formatDateToYYYYMMDD(borrowDate);
    const returnDateStr = formatDateToYYYYMMDD(returnDate);
    const duplicateSetEquipmentIds = new Set(
      myBag.equipmentEntity
        .filter(
          (item) =>
            item.borrowDate === borrowDateStr &&
            item.returnDate === returnDateStr,
        )
        .flatMap((item) =>
          'equipmentSet' in item
            ? item.equipmentSet.equipmentSetItems.map(
                (entry) => entry.equipment.id,
              )
            : [],
        ),
    );

    await this.prisma.$transaction(async (tx) => {
      const [equipments, bagItems] = await Promise.all([
        tx.equipment.findMany({
          where: { id: { in: equipmentIds } },
          select: {
            id: true,
            title: true,
            _count: {
              select: {
                equipmentTags: {
                  where: {
                    status: 'available',
                    equipmentBookings: {
                      none: {
                        status: { in: ['approved', 'picked_up'] },
                        bookingDate: { lte: returnDate },
                        returnDate: { gte: borrowDate },
                      },
                    },
                  },
                },
              },
            },
          },
        }),
        tx.bagEquipmentItem.findMany({
          where: {
            bagId: myBag.id,
            equipmentId: { in: equipmentIds },
            borrowDate,
            returnDate,
          },
          select: { equipmentId: true, itemCount: true },
        }),
      ]);
      const equipmentMap = new Map(equipments.map((item) => [item.id, item]));
      const bagItemMap = new Map(
        bagItems.map((item) => [item.equipmentId, item]),
      );

      for (const [equipmentId, { quantity }] of equipmentSetItemsMap) {
        const equipment = equipmentMap.get(equipmentId);
        if (!equipment) throw new NotFoundException('ไม่พบอุปกรณ์นี้ในระบบ');
        if (duplicateSetEquipmentIds.has(equipmentId)) {
          throw new BadRequestException(
            `ไม่สามารถเพิ่มอุปกรณ์ "${equipment.title}" ได้ เนื่องจากมีอุปกรณ์นี้อยู่ในเซ็ตที่คุณเลือกแล้วในวันเดียวกัน`,
          );
        }
        const availableStock = equipment._count.equipmentTags;
        const currentCount = bagItemMap.get(equipmentId)?.itemCount ?? 0;
        if (currentCount + quantity > availableStock) {
          throw new BadRequestException(
            `อุปกรณ์ในสต็อกไม่เพียงพอในช่วงวันที่เลือก (คงเหลือ ${availableStock})`,
          );
        }
      }

      for (const [equipmentId, { quantity }] of equipmentSetItemsMap) {
        await tx.bagEquipmentItem.upsert({
          where: {
            bagId_equipmentId_borrowDate_returnDate: {
              bagId: myBag.id,
              equipmentId,
              borrowDate,
              returnDate,
            },
          },
          update: { itemCount: { increment: quantity } },
          create: {
            bagId: myBag.id,
            equipmentId,
            borrowDate,
            returnDate,
            itemCount: quantity,
            isSelected: false,
          },
        });
      }
    });

    const updatedBag = await this.getMyBag(targetUserId);
    this.bagGateway.notifyBagUpdated(targetUserId);
    return updatedBag;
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
    const mergedLabItems = formattedLabItems.flatMap((item, index, items) => {
      const otherSlot = items.find(
        (other) =>
          other.labId === item.labId &&
          other.date === item.date &&
          ((item.slot === 'morning' && other.slot === 'afternoon') ||
            (item.slot === 'afternoon' && other.slot === 'morning')),
      );
      if (!otherSlot) return [item];
      if (items.indexOf(otherSlot) < index) return [];
      return [
        {
          ...item,
          slot: 'full_day' as TimeSlot,
          status: item.status || otherSlot.status,
          isSelected: item.isSelected && otherSlot.isSelected,
        },
      ];
    });

    const { equipmentEntity } = await generateEquipmentEntity({
      prisma: this.prisma,
      equipmentItems: updateBag.equipmentItems.map((item) => ({
        ...item,
        quantity: item.itemCount,
      })),
      equipmentSetItems: updateBag.equipmentSetItems.map((item) => ({
        ...item,
        quantity: item.itemCount,
      })),
    });

    const { equipmentItems, equipmentSetItems, ...bagData } = updateBag;

    return {
      ...bagData,
      equipmentCount: equimpentItemSum + equipmentSetCount,
      equipmentEntity,
      labItems: mergedLabItems,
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
        borrowDate: borrowDate,
        returnDate: returnDate,
      },
    });

    if (existingItem) {
      throw new BadRequestException('มีเซ็ตอุปกรณ์นี้อยู่ในกระเป๋าแล้ว');
    }

    const equipmentIds = existingSet.equipmentSetItems.map(
      (item) => item.equipmentId,
    );

    const newBorrowDateStr = formatDateToYYYYMMDD(borrowDate);
    const newReturnDateStr = formatDateToYYYYMMDD(returnDate);

    const duplicateEquipmentIdsInBag = new Set(
      bag.equipmentEntity
        .filter((item) => {
          return (
            item.borrowDate === newBorrowDateStr &&
            item.returnDate === newReturnDateStr
          );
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
      duplicateEquipmentIdsInBag.has(item.equipmentId),
    );

    if (duplicateItem) {
      throw new BadRequestException(
        `ไม่สามารถเพิ่มเซ็ตนี้ได้ เนื่องจากอุปกรณ์ "${duplicateItem.equipment.title}" มีอยู่ในกระเป๋าแล้วในวันเดียวกัน`,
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

    const newBorrowDateStr = formatDateToYYYYMMDD(borrowDate);
    const newReturnDateStr = formatDateToYYYYMMDD(returnDate);

    const duplicateSetEquipmentIdsInBag = new Set(
      bag.equipmentEntity
        .filter((item) => {
          return (
            item.borrowDate === newBorrowDateStr &&
            item.returnDate === newReturnDateStr
          );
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

    if (duplicateSetEquipmentIdsInBag.has(equipmentId)) {
      throw new BadRequestException(
        `ไม่สามารถเพิ่มอุปกรณ์ "${existingEquipment.title}" ได้ เนื่องจากมีอุปกรณ์นี้อยู่ในเซ็ตที่คุณเลือกแล้วในวันเดียวกัน`,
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
      const labItem = await this.prisma.bagLabItem.findUniqueOrThrow({
        where: { id: itemId },
        include: { borrowBag: { select: { userId: true, id: true } } },
      });
      await this.prisma.bagLabItem.deleteMany({
        where: {
          bagId: labItem.bagId,
          labId: labItem.labId,
          date: labItem.date,
        },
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
        select: {
          bagId: true,
          labId: true,
          date: true,
          isSelected: true,
        },
      });

      if (!item) {
        throw new NotFoundException('ไม่พบรายการนี้ในกระเป๋า');
      }

      return this.prisma.bagLabItem.updateMany({
        where: { bagId: item.bagId, labId: item.labId, date: item.date },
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
