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
    const bag = await this.prisma.borrowBag.findFirst({
      where: { userId },
      include: {
        equipmentItems: {
          include: { equipment: true },
        },
        labItems: { include: { laboratory: true } },
      },
    });

    if (!bag) {
      return await this.prisma.borrowBag.create({
        data: { userId },
        include: {
          equipmentItems: { include: { equipment: true } },
          labItems: { include: { laboratory: true } },
        },
      });
    }

    return await this.syncBagTotals(bag.id);
  }

  async addtoBag(data: AddToBagDto) {
    const {
      userId,
      labId,
      equipmentId,
      startDate,
      endDate,
      slot,
      equipmentSetId,
    } = data;
    const user = await this.userService.findOne({ id: userId });

    if (!user) {
      throw new BadRequestException('ไม่พบผู้ใช้');
    }
    const myBag = await this.getMyBag(user.id);

    if (equipmentSetId) {
      if (!startDate || !endDate) {
        throw new BadRequestException('กรุณาระบุวันที่เริ่มใช้งานกับวันที่คืน');
      }

      await this.createEquipmentSet(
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

    this.bagGateway.notifyBagUpdated(userId);

    return this.getMyBag(userId);
  }

  async syncBagTotals(bagId: string) {
    const bag = await this.prisma.borrowBag.findUnique({
      where: { id: bagId },
      include: {
        equipmentItems: true,
        labItems: true,
      },
    });

    if (!bag) return;

    const equimpentItemSum = bag.equipmentItems.reduce(
      (sum, item) => sum + item.itemCount,
      0,
    );

    const totalQty = equimpentItemSum + bag.labItems.length;

    const totalItemCount = bag.labItems.length + bag.equipmentItems.length;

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
        labItems: {
          orderBy: { createdAt: 'asc' },
          select: {
            id: true,
            bagId: true,
            labId: true,
            date: true,
            slot: true,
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
        };
      }),
    );

    return {
      ...updateBag,
      equipmentCount: equimpentItemSum,
      equipmentItems: formattedEquipmentItems,
      labItems: formattedLabItems,
    };
  }

  async createEquipmentSet(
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
    });

    if (!existingSet) {
      throw new NotFoundException('ไม่พบเซ็ตอุปกรณ์นี้');
    }

    const existingItem = await this.prisma.bagEquipmentSetItem.findFirst({
      where: {
        equipmentSetId: existingSet.id,
      },
    });

    if (existingItem) {
      throw new BadRequestException('มีเซ็ตอุปกรณ์นี้อยู่ในกระเป๋าแล้ว');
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
    bagId: string,
    equipmentId: string,
    borrowDate: Date,
    returnDate: Date,
  ) {
    const totalStock = await this.equipmentService.getTotalStock(equipmentId);

    const currentItem = await this.prisma.bagEquipmentItem.findFirst({
      where: {
        equipmentId,
        bagId: bagId,
      },
      include: { equipment: true },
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
        labItems: true,
        equipmentItems: true,
        equipmentSetItems: true,
      },
    });

    if (!borrowBag) {
      throw new NotFoundException('ไม่พบกระเป๋านี้');
    }

    if (type === 'equipment') {
      const items = await this.prisma.bagEquipmentItem.findMany({
        where: { bagId },
        select: { id: true, isSelected: true },
      });

      const allSelected = items.every((item) => item.isSelected);

      await this.prisma.bagEquipmentItem.updateMany({
        where: { bagId: borrowBag.id },
        data: {
          isSelected: !allSelected,
        },
      });

      this.bagGateway.notifyBagUpdated(borrowBag.userId);

      return { message: 'equipment update success' };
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
