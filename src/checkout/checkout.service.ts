import { BadRequestException, Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import type { BorrowValues } from '@/schemas';
import { AuthUser } from '@/types';
import { PrismaService } from 'prisma/prisma.service';
import { MailService } from 'src/mail/mail.service';
import { RedisService } from '@/redis/redis.service';

type BorrowBagWithItems = Prisma.BorrowBagGetPayload<{
  include: {
    labItems: true;
    equipmentItems: true;
  };
}>;

@Injectable()
export class CheckoutService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly mail: MailService,
    private readonly redis: RedisService,
  ) {}

  async checkout(data: BorrowValues, currentUser: AuthUser) {
    let requestId: string | null = null;
    await this.prisma.$transaction(async (tx) => {
      const userBag = await tx.borrowBag.findFirst({
        where: { userId: currentUser.userId },
        include: {
          labItems: true,
          equipmentItems: true,
        },
      });

      if (
        !userBag ||
        (userBag.labItems.length === 0 && userBag.equipmentItems.length === 0)
      ) {
        throw new BadRequestException('ไม่พบของในกระเป๋า');
      }

      const request = await this.createBorrowRequest(
        tx,
        data,
        userBag,
        currentUser.userId,
      );
      requestId = request.id;

      await this.deleteEquipmentItems(userBag.id, tx);
      await this.deleteLabItems(userBag.id, tx);
    });

    if (requestId) {
      this.mail.sendBorrowRequest(requestId).catch((err) => {
        console.error('Failed to send email:', err);
      });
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
    const equipment = data.equipment;
    const lab = data.lab;

    // expired Date
    const now = new Date();
    const expiresDate = new Date(now);
    expiresDate.setDate(expiresDate.getDate() + 2);

    // is Selcted
    const selectedEquipment = userBag.equipmentItems.filter(
      (item) => item.isSelected && item.itemCount > 0,
    );

    // create Equpment Request Item etc. equipment id  , quantity
    const createEquipmentRequestItem: {
      equipmentId: string;
      quantity: number;
    }[] = [];

    selectedEquipment.map((eq) => {
      createEquipmentRequestItem.push({
        equipmentId: eq.equipmentId,
        quantity: eq.itemCount,
      });
    });

    // create equipmentBooking and assign Equipment Tag

    const bookingToCreate: {
      equipmentId: string;
      equipmentTagId: string;
      bookingDate: Date;
      returnDate: Date;
      expiresAt: Date;
    }[] = [];

    // กันเรื่องยื่มอุปกรณ์เดียวกันแต่คนละวัน แต่วันซ้อนกัน
    const usedTag = new Set<string>();

    for (const item of selectedEquipment) {
      const availableTag = await tx.equipmentTag.findMany({
        where: {
          equipmentId: item.equipmentId,
          status: 'available',
          equipmentBookings: {
            none: {
              status: { in: ['approved', 'picked_up'] },
              bookingDate: { lte: item.returnDate },
              returnDate: { gte: item.borrowDate },
            },
          },
        },
      });

      const freeTags = availableTag.filter((t) => !usedTag.has(t.id));

      if (freeTags.length < item.itemCount) {
        throw new BadRequestException(
          `อุปกรณ์บางรายการมีจำนวนไม่เพียงพอในช่วงวันที่เลือก`,
        );
      }

      const assigned = freeTags.slice(0, item.itemCount);

      for (const tag of assigned) {
        usedTag.add(tag.id);
        bookingToCreate.push({
          equipmentId: item.equipmentId,
          equipmentTagId: tag.id,
          bookingDate: item.borrowDate,
          returnDate: item.returnDate,
          expiresAt: expiresDate,
        });
      }
    }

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

    return await tx.borrowRequest.create({
      data: {
        userId: userId,
        fullName: userInfo.fullName,
        email: userInfo.email,
        studentId: userInfo.studentId,
        phone: userInfo.phone,
        educationLevel: userInfo.educationLevel,
        idCardImage: userInfo.idCardImageKey,
        ...(userBag.equipmentItems.length > 0 &&
          selectedEquipment &&
          equipment && {
            equipmentDetail: {
              create: {
                subjectId: equipment?.subjectId,
                teacherId: equipment?.teacherId,
                purpose: equipment?.purpose,
                additionalItems: equipment?.additionalItems,

                equipmentRequestItems: {
                  createMany: {
                    data: createEquipmentRequestItem,
                  },
                },
                equipmentBookings: {
                  createMany: {
                    data: bookingToCreate,
                  },
                },
              },
            },
          }),

        ...(userBag.labItems.length > 0 &&
          lab && {
            labBookingDetails: {
              create: {
                subjectId: lab.subjectId,
                teacherId: lab.teacherId,
                usageDetails: lab.usageDetails,
                memberNames: lab.memberNames,
                labBookings: {
                  createMany: {
                    data: userBag.labItems
                      .filter((lab) => lab.isSelected)
                      .map((item) => ({
                        laboratoryId: item.labId,
                        bookingDate: item.date,
                        slot: item.slot,
                        expiresAt: expiresDate,
                      })),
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

  async findRequest(userId: string) {
    return await this.prisma.borrowRequest.findMany({
      where: { userId },
    });
  }
}
