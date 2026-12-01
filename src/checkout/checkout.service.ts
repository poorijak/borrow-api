import { RequestGateway } from '@/request/request.gateway';
import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import type { BorrowValues } from '@/schemas';
import { type AuthUser } from '@/types';
import { PrismaService } from 'prisma/prisma.service';
import { RedisService } from '@/redis/redis.service';
import { MyBagGateway } from '@/my-bag/my-bag.gateway';
import { MailProducer } from '@/queue/producers/mail.producer';
import { randomInt } from 'crypto';

type BorrowBagWithItems = Prisma.BorrowBagGetPayload<{
  include: {
    labItems: true;
    equipmentItems: true;
    equipmentSetItems: true;
  };
}>;

@Injectable()
export class CheckoutService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly redis: RedisService,
    private readonly myBagSocket: MyBagGateway,
    private readonly mailProducer: MailProducer,
    private readonly requestGateway: RequestGateway,
  ) {}

  async checkout(data: BorrowValues, currentUser: AuthUser) {
    const userId = data.userId ?? currentUser.userId;
    let requestId: string | null = null;
    await this.prisma.$transaction(async (tx) => {
      const userBag = await tx.borrowBag.findFirst({
        where: { userId },
        include: {
          labItems: true,
          equipmentItems: true,
          equipmentSetItems: true,
        },
      });

      if (!userBag) {
        throw new NotFoundException('ไม่พบเจอกระเป๋า');
      }

      const hasSelectedItems = [
        ...userBag.equipmentSetItems,
        ...userBag.labItems,
        ...userBag.equipmentItems,
      ].some((item) => item.isSelected);

      if (!hasSelectedItems) {
        throw new BadRequestException('กรุณาเลือกรายการที่ต้องการยืม');
      }

      const request = await this.createBorrowRequest(tx, data, userBag, userId);
      requestId = request.id;

      await this.deleteEquipmentItems(userBag.id, tx);
      await this.deleteLabItems(userBag.id, tx);
      await this.deleteEquipmentSetItems(userBag.id, tx);
    });

    this.myBagSocket.notifyBagUpdated(userId);

    if (requestId) {
      this.requestGateway.notifyRequestUpdated(requestId);
      await this.mailProducer.addSendEmailJob(requestId);
    }
    return { success: true, requestId };
  }

  async createBorrowRequest(
    tx: Prisma.TransactionClient,
    data: BorrowValues,
    userBag: BorrowBagWithItems,
    userId: string,
  ) {
    const userInfo = data.step1;
    const equipmentInfo = data.equipment;
    const labInfo = data.lab;

    const now = new Date();
    const expiresDate = new Date(now);
    expiresDate.setDate(expiresDate.getDate() + 2);

    const selectedEquipment = userBag.equipmentItems.filter(
      (item) => item.isSelected && item.itemCount > 0,
    );

    const selectedEquipmentSet = userBag.equipmentSetItems.filter(
      (set) => set.isSelected,
    );

    const createEquipmentRequestItem: {
      equipmentId: string;
      quantity: number;
      borrowDate: Date;
      returnDate: Date;
    }[] = [];

    const createEquipmentSetRequestItem: {
      equipmentSetId: string;
      quantity: number;
      borrowDate: Date;
      returnDate: Date;
    }[] = [];

    selectedEquipment.forEach((eq) => {
      createEquipmentRequestItem.push({
        equipmentId: eq.equipmentId,
        quantity: eq.itemCount,
        borrowDate: new Date(eq.borrowDate),
        returnDate: new Date(eq.returnDate),
      });
    });

    selectedEquipmentSet.forEach((set) => {
      createEquipmentSetRequestItem.push({
        equipmentSetId: set.equipmentSetId,
        quantity: set.itemCount,
        borrowDate: new Date(set.borrowDate),
        returnDate: new Date(set.returnDate),
      });
    });

    if (data.step1.usedUserProfile) {
      await tx.userProfile.upsert({
        where: { userId },
        create: {
          userId,
          fullName: userInfo.fullName,
          email: userInfo.email,
          studentId: userInfo.studentId,
          phone: userInfo.phone,
          educationLevel: userInfo.educationLevel,
          idCardImage: userInfo.idCardImageKey,
        },
        update: {
          fullName: userInfo.fullName,
          email: userInfo.email,
          studentId: userInfo.studentId,
          phone: userInfo.phone,
          educationLevel: userInfo.educationLevel,
          idCardImage: userInfo.idCardImageKey,
        },
      });

      await this.redis.delPattern('userProfile:*');
    }

    const canEquipentCreate =
      (userBag.equipmentItems.length > 0 ||
        userBag.equipmentSetItems.length > 0) &&
      (selectedEquipment.length > 0 || selectedEquipmentSet.length > 0) &&
      equipmentInfo;

    return await tx.borrowRequest.create({
      data: {
        userId: userId,
        requestCode: await this.generateUniqueRequestCode(tx),
        fullName: userInfo.fullName,
        email: userInfo.email,
        studentId: userInfo.studentId,
        phone: userInfo.phone,
        educationLevel: userInfo.educationLevel,
        idCardImage: userInfo.idCardImageKey,
        ...(canEquipentCreate && {
          equipmentDetail: {
            create: {
              subjectId: equipmentInfo?.subjectId,
              teacherId: equipmentInfo?.teacherId,
              purpose: equipmentInfo?.purpose,
              additionalItems: equipmentInfo?.additionalItems,

              ...(createEquipmentRequestItem.length > 0 && {
                equipmentRequestItems: {
                  createMany: {
                    data: createEquipmentRequestItem,
                  },
                },
              }),
              ...(createEquipmentSetRequestItem.length > 0 && {
                equipmentSetRequestItems: {
                  createMany: {
                    data: createEquipmentSetRequestItem,
                  },
                },
              }),
            },
          },
        }),

        ...(userBag.labItems.length > 0 &&
          labInfo && {
            labBookingDetails: {
              create: {
                subjectId: labInfo.subjectId,
                teacherId: labInfo.teacherId,
                usageDetails: labInfo.usageDetails,
                memberNames: labInfo.memberNames,
                labBookings: {
                  createMany: {
                    data: userBag.labItems
                      .filter((lab) => lab.isSelected)
                      .flatMap((item) =>
                        (item.slot === 'full_day'
                          ? (['morning', 'afternoon'] as const)
                          : [item.slot]
                        ).map((slot) => ({
                          laboratoryId: item.labId,
                          bookingDate: item.date,
                          slot,
                          expiresAt: expiresDate,
                        })),
                      ),
                  },
                },
              },
            },
          }),
      },
    });
  }

  async deleteEquipmentItems(bagId: string, tx: Prisma.TransactionClient) {
    return await tx.bagEquipmentItem.deleteMany({
      where: { bagId, isSelected: true },
    });
  }
  async deleteLabItems(bagId: string, tx: Prisma.TransactionClient) {
    return await tx.bagLabItem.deleteMany({
      where: { bagId, isSelected: true },
    });
  }
  async deleteEquipmentSetItems(bagId: string, tx: Prisma.TransactionClient) {
    return await tx.bagEquipmentSetItem.deleteMany({
      where: { bagId, isSelected: true },
    });
  }

  async findRequest(userId: string) {
    return await this.prisma.borrowRequest.findMany({
      where: { userId },
    });
  }

  async generateUniqueRequestCode(
    tx: Prisma.TransactionClient,
  ): Promise<string> {
    let isUnique = false;
    let code = '';
    while (!isUnique) {
      const randomNum = randomInt(1000000, 9999999);
      code = `CMM-${randomNum}`;

      const existing = await tx.borrowRequest.findUnique({
        where: { requestCode: code },
      });

      if (!existing) isUnique = true;
    }

    return code;
  }
}
