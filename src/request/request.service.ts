import { overduePickupWhere } from '@/common/libs/equipment-overdue';
import { type AddEquipmentItemDto } from './dto/add-equipment-item.dto';
import { type CustomEquipmentItemDto } from './dto/replace-equipment-item.dto';
import { RedisService } from '@/redis/redis.service';
import { type RequestUsageDto } from './dto/request-usage.dto';
import { RequestGateway } from './request.gateway';
import { type ApproveRequestDto } from './dto/approve-request.dto';
import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from 'prisma/prisma.service';
import {
  formatDateThaiFull,
  formatDateToDDMMYY,
} from 'src/common/libs/formater/format.date';
import { mergeBookings } from 'src/laboratory/merge-bookings';
import { type GetRequestsQueryDto } from './dto/get-requests-query.dto';
import {
  EquipmentStatus,
  LabStatus,
  Prisma,
  RequestStatus,
} from '@prisma/client';
import { CourseService } from 'src/course/course.service';
import { UserService } from 'src/user/user.service';
import { generateEquipmentEntity } from '@/common/libs/generateEquipmentEntity';
import { RequestListResponse } from './entities/request.entity';
import { EquipmentGateway } from '@/equipment/equipment.gateway';
import { EquipmentSetGateway } from '@/equipment-set/equipment-set.gateway';
import { LaboratoryGateway } from '@/laboratory/laboratory.gateway';
import { EquipmentService } from '@/equipment/equipment.service';
import { type GetEquipmentTagAvailabilityQuery } from './dto/equipment-replacement-options.dto';

@Injectable()
export class RequestService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly courseService: CourseService,
    private readonly userService: UserService,
    private readonly requestGateway: RequestGateway,
    private readonly equpmentSocket: EquipmentGateway,
    private readonly equipmentSetSocket: EquipmentSetGateway,
    private readonly laboratorySocket: LaboratoryGateway,
    private readonly equipmentService: EquipmentService,
    private readonly redis: RedisService,
  ) {}

  async getEquipmentReplacementOptions(
    requestId: string,
    itemId: string | undefined,
    query: GetEquipmentTagAvailabilityQuery,
  ) {
    const detail = itemId
      ? (
          await this.prisma.equipmentRequestItem.findFirst({
            where: { id: itemId, detail: { requestId } },
            select: { detail: { select: { status: true } } },
          })
        )?.detail
      : await this.prisma.equipmentDetail.findUnique({
          where: { requestId },
          select: { status: true },
        });

    if (!detail)
      throw new NotFoundException('ไม่พบรายการหรือรายละเอียดคำขออุปกรณ์');

    if (detail.status !== 'pending_staff' && detail.status !== 'approved') {
      throw new ConflictException('สถานะคำขอไม่สามารถแก้ไขอุปกรณ์ได้');
    }

    return this.equipmentService.getTagAvailability(query);
  }

  async replaceEquipmentItem(
    requestId: string,
    itemId: string,
    { equipmentId, quantity }: CustomEquipmentItemDto,
  ) {
    let result;

    try {
      result = await this.prisma.$transaction(async (tx) => {
        await tx.$queryRaw`
          SELECT "id" FROM "BorrowRequest"
          WHERE "id" = ${requestId} FOR UPDATE
        `;

        const item = await tx.equipmentRequestItem.findFirst({
          where: { id: itemId, detail: { requestId } },
          include: { detail: true, bookings: true },
        });

        if (!item) throw new NotFoundException('ไม่พบรายการอุปกรณ์ในคำขอนี้');

        const status = item.detail.status;

        if (status !== 'pending_staff' && status !== 'approved') {
          throw new ConflictException('สถานะนี้ไม่สามารถแก้ไขอุปกรณ์ได้');
        }

        const equipmentIds = [
          ...new Set([item.equipmentId, equipmentId]),
        ].sort();

        for (const id of equipmentIds) {
          await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${id}))`;
        }

        const equipment = await tx.equipment.findUnique({
          where: { id: equipmentId },
          select: {
            id: true,
            status: true,
            category: { select: { mainCategoryId: true } },
          },
        });

        if (!equipment || equipment.status !== 'active') {
          throw new BadRequestException('อุปกรณ์ที่เลือกไม่พร้อมใช้งาน');
        }

        const duplicate = await tx.equipmentRequestItem.findFirst({
          where: {
            id: { not: item.id },
            detailId: item.detailId,
            equipmentId,
            borrowDate: item.borrowDate,
            returnDate: item.returnDate,
          },
          select: { id: true },
        });

        if (duplicate) {
          throw new ConflictException(
            'มีอุปกรณ์นี้ในช่วงวันเดียวกันอยู่แล้ว กรุณาแก้จำนวนที่รายการนั้น',
          );
        }

        if (status === 'approved') {
          if (
            item.bookings.length !== item.quantity ||
            item.bookings.some((booking) => booking.status !== 'approved')
          ) {
            throw new ConflictException(
              'ข้อมูลการจองของรายการนี้ยังไม่พร้อมสำหรับการแก้ไข',
            );
          }

          const oldBookingIds = item.bookings.map((booking) => booking.id);
          const now = new Date();

          const tags = await tx.equipmentTag.findMany({
            where: {
              equipmentId,
              status: 'available',
              equipmentBookings: {
                none: {
                  id: { notIn: oldBookingIds },
                  OR: [
                    {
                      status: { in: ['approved', 'picked_up'] },
                      bookingDate: { lte: item.returnDate },
                      returnDate: { gte: item.borrowDate },
                    },
                    { status: 'overDue' },
                    overduePickupWhere(now),
                  ],
                },
              },
            },
            orderBy: { id: 'asc' },
            take: quantity,
            select: { id: true },
          });

          if (tags.length < quantity) {
            throw new ConflictException(
              `อุปกรณ์ว่างไม่ครบ ${quantity} เครื่องในช่วงวันที่เลือก`,
            );
          }

          const expiresAt = new Date(
            Math.min(
              ...item.bookings.map((booking) => booking.expiresAt.getTime()),
            ),
          );

          await tx.equipmentBooking.deleteMany({
            where: {
              requestItemId: item.id,
              detailId: item.detailId,
              status: 'approved',
            },
          });

          await tx.equipmentBooking.createMany({
            data: tags.map((tag) => ({
              detailId: item.detailId,
              requestItemId: item.id,
              equipmentId,
              equipmentTagId: tag.id,
              equipmentCategoryId: equipment.category.mainCategoryId,
              bookingDate: item.borrowDate,
              returnDate: item.returnDate,
              expiresAt,
              status: 'approved' as const,
            })),
          });
        } else if (item.bookings.length) {
          throw new ConflictException(
            'รายการรออนุมัติมีข้อมูลการจอง กรุณาตรวจสอบก่อนแก้ไข',
          );
        }

        const updatedItem = await tx.equipmentRequestItem.update({
          where: { id: item.id },
          data: { equipmentId, quantity },
          include: { bookings: true },
        });

        const updatedAt = new Date();

        await tx.equipmentDetail.update({
          where: { id: item.detailId },
          data: { updatedAt },
        });

        await tx.borrowRequest.update({
          where: { id: requestId },
          data: { updatedAt },
        });

        return updatedItem;
      });
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === 'P2002'
      ) {
        throw new ConflictException('รายการอุปกรณ์ซ้ำกับรายการที่มีอยู่');
      }

      throw error;
    }

    await Promise.all([
      this.redis.delPattern('equipment:*'),
      this.redis.delPattern('equipment-set:*'),
      this.redis.delPattern('category:*'),
    ]);

    this.requestGateway.notifyRequestUpdated(requestId);
    this.equpmentSocket.notifyEquipmentUpdated();
    this.equipmentSetSocket.notifyEquipmentSetUpdated();

    return result;
  }

  async addEquipmentItem(
    requestId: string,
    { equipmentId, quantity, borrowDate, returnDate }: AddEquipmentItemDto,
  ) {
    if (
      !(borrowDate instanceof Date) ||
      !(returnDate instanceof Date) ||
      !Number.isFinite(borrowDate.getTime()) ||
      !Number.isFinite(returnDate.getTime()) ||
      borrowDate > returnDate
    ) {
      throw new BadRequestException('ช่วงวันที่ยืมและคืนอุปกรณ์ไม่ถูกต้อง');
    }

    let result;

    try {
      result = await this.prisma.$transaction(async (tx) => {
        await tx.$queryRaw`
          SELECT "id" FROM "BorrowRequest"
          WHERE "id" = ${requestId} FOR UPDATE
        `;

        const detail = await tx.equipmentDetail.findUnique({
          where: { requestId },
          select: { id: true, status: true },
        });

        if (!detail) throw new NotFoundException('ไม่พบรายละเอียดคำขออุปกรณ์');

        if (detail.status !== 'pending_staff' && detail.status !== 'approved') {
          throw new ConflictException('สถานะนี้ไม่สามารถเพิ่มอุปกรณ์ได้');
        }

        await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${equipmentId}))`;

        const equipment = await tx.equipment.findUnique({
          where: { id: equipmentId },
          select: {
            id: true,
            status: true,
            category: { select: { mainCategoryId: true } },
          },
        });

        if (!equipment || equipment.status !== 'active') {
          throw new BadRequestException('อุปกรณ์ที่เลือกไม่พร้อมใช้งาน');
        }

        const duplicate = await tx.equipmentRequestItem.findFirst({
          where: { detailId: detail.id, equipmentId, borrowDate, returnDate },
          select: { id: true },
        });

        if (duplicate) {
          throw new ConflictException(
            'มีอุปกรณ์นี้ในช่วงวันเดียวกันอยู่แล้ว กรุณาแก้จำนวนที่รายการนั้น',
          );
        }

        let tagIds: string[] = [];
        const now = new Date();

        if (detail.status === 'approved') {
          const tags = await tx.equipmentTag.findMany({
            where: {
              equipmentId,
              status: 'available',
              equipmentBookings: {
                none: {
                  OR: [
                    {
                      status: { in: ['approved', 'picked_up'] },
                      bookingDate: { lte: returnDate },
                      returnDate: { gte: borrowDate },
                    },
                    { status: 'overDue' },
                    overduePickupWhere(now),
                  ],
                },
              },
            },
            orderBy: { id: 'asc' },
            take: quantity,
            select: { id: true },
          });

          if (tags.length < quantity) {
            throw new ConflictException(
              `อุปกรณ์ว่างไม่ครบ ${quantity} เครื่องในช่วงวันที่เลือก`,
            );
          }

          tagIds = tags.map((tag) => tag.id);
        }

        const item = await tx.equipmentRequestItem.create({
          data: {
            detailId: detail.id,
            equipmentId,
            quantity,
            borrowDate,
            returnDate,
          },
        });

        if (detail.status === 'approved') {
          const expiresAt = new Date(now);
          expiresAt.setDate(expiresAt.getDate() + 2);

          await tx.equipmentBooking.createMany({
            data: tagIds.map((equipmentTagId) => ({
              detailId: detail.id,
              requestItemId: item.id,
              equipmentId,
              equipmentTagId,
              equipmentCategoryId: equipment.category.mainCategoryId,
              bookingDate: borrowDate,
              returnDate,
              expiresAt,
              status: 'approved' as const,
            })),
          });
        }

        const updatedAt = new Date();

        await tx.equipmentDetail.update({
          where: { id: detail.id },
          data: { updatedAt },
        });
        await tx.borrowRequest.update({
          where: { id: requestId },
          data: { updatedAt },
        });

        return tx.equipmentRequestItem.findUniqueOrThrow({
          where: { id: item.id },
          include: { bookings: true },
        });
      });
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === 'P2002'
      ) {
        throw new ConflictException('รายการอุปกรณ์ซ้ำกับรายการที่มีอยู่');
      }

      throw error;
    }

    if (result.bookings.length) {
      await Promise.all([
        this.redis.delPattern('equipment:*'),
        this.redis.delPattern('category:*'),
      ]);
      this.equpmentSocket.notifyEquipmentUpdated();
    }

    this.requestGateway.notifyRequestUpdated(requestId);

    return result;
  }

  async deleteEquipmentItem(requestId: string, itemId: string) {
    const result = await this.prisma.$transaction(async (tx) => {
      await tx.$queryRaw`
        SELECT "id" FROM "BorrowRequest"
        WHERE "id" = ${requestId} FOR UPDATE
      `;

      const item = await tx.equipmentRequestItem.findFirst({
        where: { id: itemId, detail: { requestId } },
        include: { detail: true, bookings: true },
      });

      if (!item) throw new NotFoundException('ไม่พบรายการอุปกรณ์ในคำขอนี้');

      const status = item.detail.status;

      if (status !== 'pending_staff' && status !== 'approved') {
        throw new ConflictException('สถานะนี้ไม่สามารถลบรายการอุปกรณ์ได้');
      }

      const [itemCount, setCount] = await Promise.all([
        tx.equipmentRequestItem.count({ where: { detailId: item.detailId } }),
        tx.equipmentSetRequestItem.count({
          where: { detailId: item.detailId },
        }),
      ]);

      if (itemCount + setCount <= 1) {
        throw new ConflictException(
          'ไม่สามารถลบรายการสุดท้ายของคำขออุปกรณ์ได้',
        );
      }

      await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${item.equipmentId}))`;

      if (status === 'approved') {
        if (
          item.bookings.length !== item.quantity ||
          item.bookings.some((booking) => booking.status !== 'approved')
        ) {
          throw new ConflictException(
            'ข้อมูลการจองของรายการนี้ยังไม่พร้อมสำหรับการลบ',
          );
        }

        await tx.equipmentBooking.deleteMany({
          where: {
            requestItemId: item.id,
            detailId: item.detailId,
            status: 'approved',
          },
        });
      } else if (item.bookings.length) {
        throw new ConflictException(
          'รายการรออนุมัติมีข้อมูลการจอง กรุณาตรวจสอบก่อนลบ',
        );
      }

      await tx.equipmentRequestItem.delete({ where: { id: item.id } });

      const updatedAt = new Date();

      await tx.equipmentDetail.update({
        where: { id: item.detailId },
        data: { updatedAt },
      });

      await tx.borrowRequest.update({
        where: { id: requestId },
        data: { updatedAt },
      });

      return { id: item.id, requestId, releasedBookings: item.bookings.length };
    });

    if (result.releasedBookings > 0) {
      await Promise.all([
        this.redis.delPattern('equipment:*'),
        this.redis.delPattern('category:*'),
      ]);
      this.equpmentSocket.notifyEquipmentUpdated();
    }

    this.requestGateway.notifyRequestUpdated(requestId);

    return { id: result.id, requestId, deleted: true };
  }

  async markRequestRead(requestId: string) {
    const changed = await this.prisma.$queryRaw<{ id: string }[]>`
      UPDATE "BorrowRequest" SET "isRead" = TRUE
      WHERE "id" = ${requestId} AND "isRead" = FALSE
      RETURNING "id"
    `;
    if (!changed.length) {
      const request = await this.prisma.borrowRequest.findUnique({
        where: { id: requestId },
        select: { id: true },
      });
      if (!request) throw new NotFoundException('ไม่พบคำขอนี้');
    } else {
      this.requestGateway.notifyRequestUpdated(requestId);
    }
    return { id: requestId, isRead: true };
  }

  async approveRequest(
    requestId: string,
    staffId: string,
    { type, status, remark }: ApproveRequestDto,
  ) {
    if (!['equipment', 'laboratory', 'lab'].includes(type)) {
      throw new BadRequestException('ประเภทคำขอไม่ถูกต้อง');
    }

    if (!['approved', 'rejected'].includes(status)) {
      throw new BadRequestException(
        'สถานะต้องเป็น approved หรือ rejected เท่านั้น',
      );
    }
    if (
      status === 'rejected' &&
      (typeof remark !== 'string' || !remark.trim())
    ) {
      throw new BadRequestException('กรุณาระบุเหตุผลการปฏิเสธ');
    }
    const isApproved = status === 'approved';

    const updatedRequest = await this.prisma.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT "id" FROM "BorrowRequest" WHERE "id" = ${requestId} FOR UPDATE`;
      const request = await tx.borrowRequest.findUnique({
        where: { id: requestId },
        include: { equipmentDetail: true, labBookingDetails: true },
      });
      if (!request) throw new NotFoundException('ไม่พบคำขอนี้');
      const isEquipment = type === 'equipment';
      const detail = isEquipment
        ? request.equipmentDetail
        : request.labBookingDetails;
      if (!detail)
        throw new NotFoundException('ไม่พบรายละเอียดคำขอประเภทที่เลือก');
      if (detail.status !== 'pending_staff') {
        throw new ConflictException(
          'จัดการได้เฉพาะคำขอที่รอเจ้าหน้าที่อนุมัติ',
        );
      }
      const now = new Date();
      if (isEquipment) {
        const bookingToCreate = isApproved
          ? await this.bookingEquipment(tx, request.equipmentDetail!.id)
          : [];

        await tx.equipmentDetail.update({
          where: { requestId },
          data: {
            status,
            staffId,
            staffApprovedAt: isApproved ? now : null,
            staffRejectedAt: isApproved ? null : now,
            rejectReason: isApproved ? null : remark!.trim(),
            ...(isApproved && {
              equipmentBookings: {
                createMany: { data: bookingToCreate },
              },
            }),
          },
        });
      } else {
        await tx.labBookingDetail.update({
          where: { requestId },
          data: {
            status,
            staffId,
            staffApprovedAt: isApproved ? now : null,
            staffRejectedAt: isApproved ? null : now,
            rejectReason: isApproved ? null : remark!.trim(),
            labBookings: {
              updateMany: { where: {}, data: { status } },
            },
          },
        });
      }
      const statuses = [
        ...(request.equipmentDetail
          ? [isEquipment ? status : request.equipmentDetail.status]
          : []),
        ...(request.labBookingDetails
          ? [isEquipment ? request.labBookingDetails.status : status]
          : []),
      ];
      const parentStatus = this.resolveParentStatus(statuses, request.status);
      return tx.borrowRequest.update({
        where: { id: requestId },
        data: { status: parentStatus },
        include: { equipmentDetail: true, labBookingDetails: true },
      });
    });
    this.requestGateway.notifyRequestUpdated(requestId);
    if (type === 'equipment') {
      this.equpmentSocket.notifyEquipmentUpdated();
      this.equipmentSetSocket.notifyEquipmentSetUpdated();
    } else {
      this.laboratorySocket.notifyLaboratory();
    }
    return updatedRequest;
  }

  async bookingEquipment(tx: Prisma.TransactionClient, detailId: string) {
    const detail = await tx.equipmentDetail.findUnique({
      where: { id: detailId },
      include: {
        equipmentRequestItems: true,
        equipmentSetRequestItems: true,
      },
    });
    if (!detail) throw new NotFoundException('ไม่พบรายละเอียดคำขอ');

    const equipmentMap = new Map<
      string,
      {
        requestItemId?: string;
        equipmentId: string;
        quantity: number;
        borrowDate: Date;
        returnDate: Date;
      }
    >();
    const addEquipment = (item: {
      requestItemId?: string;
      equipmentId: string;
      quantity: number;
      borrowDate: Date;
      returnDate: Date;
    }) => {
      if (
        !Number.isInteger(item.quantity) ||
        item.quantity <= 0 ||
        !Number.isFinite(item.borrowDate.getTime()) ||
        !Number.isFinite(item.returnDate.getTime()) ||
        item.borrowDate > item.returnDate
      ) {
        throw new BadRequestException(
          'จำนวนหรือช่วงวันที่ยืมอุปกรณ์ไม่ถูกต้อง',
        );
      }
      const key = `${item.requestItemId ?? 'set'}_${item.equipmentId}_${item.borrowDate.getTime()}_${item.returnDate.getTime()}`;
      const existing = equipmentMap.get(key);
      if (existing) existing.quantity += item.quantity;
      else equipmentMap.set(key, { ...item });
    };
    for (const item of detail.equipmentRequestItems) {
      addEquipment({ ...item, requestItemId: item.id });
    }

    const setItems = await tx.equipmentSetItem.findMany({
      where: {
        setId: {
          in: detail.equipmentSetRequestItems.map(
            (item) => item.equipmentSetId,
          ),
        },
      },
      select: { setId: true, equipmentId: true, quantity: true },
    });
    const itemsBySet = new Map<string, typeof setItems>();
    for (const item of setItems) {
      const items = itemsBySet.get(item.setId) ?? [];
      items.push(item);
      itemsBySet.set(item.setId, items);
    }
    for (const set of detail.equipmentSetRequestItems) {
      const items = itemsBySet.get(set.equipmentSetId);
      if (!items?.length) {
        throw new BadRequestException('ไม่พบอุปกรณ์ในชุดที่ขอยืม');
      }
      for (const item of items) {
        addEquipment({
          equipmentId: item.equipmentId,
          quantity: item.quantity * set.quantity,
          borrowDate: set.borrowDate,
          returnDate: set.returnDate,
        });
      }
    }
    const expiresDate = new Date();
    expiresDate.setDate(expiresDate.getDate() + 2);
    const bookingToCreate: {
      requestItemId?: string;
      equipmentId: string;
      equipmentTagId: string;
      bookingDate: Date;
      returnDate: Date;
      expiresAt: Date;
      status: 'approved';
    }[] = [];

    const equipmentIds = [...equipmentMap.values()].map(
      (eqM) => eqM.equipmentId,
    );

    const unqiqueIds = [...new Set(equipmentIds)].sort();

    for (const id of unqiqueIds) {
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${id}))`;
    }

    const equipmentTags = await tx.equipmentTag.findMany({
      where: {
        equipmentId: { in: unqiqueIds },
        status: 'available',
      },
      select: {
        equipmentId: true,
        id: true,
        equipmentBookings: {
          where: { status: { in: ['approved', 'picked_up'] } },
          select: { bookingDate: true, returnDate: true, status: true },
        },
      },
    });

    for (const item of equipmentMap.values()) {
      const freeTags = equipmentTags.filter((t) => {
        let isOverlaping = false;

        if (t.equipmentId !== item.equipmentId) return false;

        const hasDbOverlap = t.equipmentBookings.some((b) => {
          const isValidStatus =
            b.status === 'approved' || b.status === 'picked_up';

          const hasDateOvelap =
            b.bookingDate <= item.returnDate && b.returnDate >= item.borrowDate;

          return isValidStatus && hasDateOvelap;
        });

        const hasRamOverlap = bookingToCreate.some(
          (b) =>
            b.equipmentTagId === t.id &&
            b.bookingDate <= item.returnDate &&
            b.returnDate >= item.borrowDate,
        );

        isOverlaping = hasDbOverlap || hasRamOverlap;

        return !isOverlaping;
      });

      if (freeTags.length < item.quantity) {
        throw new BadRequestException(
          `อุปกรณ์บางรายการมีจำนวนไม่เพียงพอในช่วงวันที่เลือก`,
        );
      }

      const assigned = freeTags.slice(0, item.quantity);

      for (const tag of assigned) {
        bookingToCreate.push({
          requestItemId: item.requestItemId,
          equipmentId: item.equipmentId,
          equipmentTagId: tag.id,
          bookingDate: item.borrowDate,
          returnDate: item.returnDate,
          expiresAt: expiresDate,
          status: 'approved',
        });
      }
    }
    return bookingToCreate;
  }

  private resolveParentStatus(
    statuses: string[],
    currentStatus: RequestStatus,
  ): RequestStatus {
    if (
      statuses.some((status) =>
        ['picked_up', 'overDue', 'used'].includes(status),
      )
    ) {
      return RequestStatus.in_progress;
    }
    const fulfilled = ['returned', 'completed'];
    const closed = [...fulfilled, 'rejected', 'expired', 'no_show'];
    if (statuses.some((status) => fulfilled.includes(status))) {
      return statuses.every((status) => closed.includes(status))
        ? RequestStatus.completed
        : RequestStatus.in_progress;
    }
    if (statuses.length && statuses.every((status) => status === 'approved'))
      return RequestStatus.approved;
    if (statuses.some((status) => status === 'approved'))
      return RequestStatus.partially_approved;
    if (statuses.some((status) => status === 'pending_staff'))
      return RequestStatus.pending_staff;
    if (statuses.length && statuses.every((status) => status === 'rejected'))
      return RequestStatus.rejected;
    if (statuses.some((status) => status === 'pending_teacher'))
      return RequestStatus.pending_teacher;
    return currentStatus;
  }

  async usageRequest(requestId: string, body: RequestUsageDto) {
    return this.updateRequestUsage(requestId, body);
  }

  private async updateRequestUsage(
    requestId: string,
    { type, action }: RequestUsageDto,
  ) {
    if (!['equipment', 'laboratory', 'lab'].includes(type)) {
      throw new BadRequestException('ประเภทคำขอไม่ถูกต้อง');
    }
    if (!['start', 'complete'].includes(action)) {
      throw new BadRequestException('action ต้องเป็น start หรือ complete');
    }
    const isEquipment = type === 'equipment';
    const updatedRequest = await this.prisma.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT "id" FROM "BorrowRequest" WHERE "id" = ${requestId} FOR UPDATE`;
      const request = await tx.borrowRequest.findUnique({
        where: { id: requestId },
        include: { equipmentDetail: true, labBookingDetails: true },
      });
      if (!request) throw new NotFoundException('ไม่พบคำขอนี้');
      const detail = isEquipment
        ? request.equipmentDetail
        : request.labBookingDetails;
      if (!detail)
        throw new NotFoundException('ไม่พบรายละเอียดคำขอประเภทที่เลือก');
      const allowedStatuses =
        action === 'start'
          ? ['approved']
          : isEquipment
            ? ['picked_up', 'overDue']
            : ['used'];
      if (!allowedStatuses.includes(detail.status)) {
        throw new ConflictException(
          `ไม่สามารถ${action === 'start' ? 'รับไปใช้' : 'คืนหรือบันทึกใช้เสร็จ'}จากสถานะ ${detail.status} ได้`,
        );
      }
      let equipmentStatus = request.equipmentDetail?.status;
      let labStatus = request.labBookingDetails?.status;
      if (isEquipment) {
        equipmentStatus =
          action === 'start'
            ? EquipmentStatus.picked_up
            : EquipmentStatus.returned;
        await tx.equipmentDetail.update({
          where: { requestId },
          data: {
            status: equipmentStatus,
            equipmentBookings: {
              updateMany: {
                where: { status: { in: allowedStatuses as EquipmentStatus[] } },
                data: { status: equipmentStatus },
              },
            },
          },
        });
      } else {
        labStatus = action === 'start' ? LabStatus.used : LabStatus.completed;
        await tx.labBookingDetail.update({
          where: { requestId },
          data: {
            status: labStatus,
            labBookings: {
              updateMany: {
                where: { status: { in: allowedStatuses as LabStatus[] } },
                data: { status: labStatus },
              },
            },
          },
        });
      }
      const statuses: string[] = [
        ...(equipmentStatus ? [equipmentStatus] : []),
        ...(labStatus ? [labStatus] : []),
      ];
      return tx.borrowRequest.update({
        where: { id: requestId },
        data: { status: this.resolveParentStatus(statuses, request.status) },
        include: { equipmentDetail: true, labBookingDetails: true },
      });
    });
    this.requestGateway.notifyRequestUpdated(requestId);
    if (isEquipment) {
      this.equpmentSocket.notifyEquipmentUpdated();
      this.equipmentSetSocket.notifyEquipmentSetUpdated();
    } else {
      this.laboratorySocket.notifyLaboratory();
    }
    return updatedRequest;
  }

  async getRequests(params: {
    skip?: number;
    take?: number;
    where?: Prisma.BorrowRequestWhereInput;
    orderBy?: Prisma.BorrowRequestOrderByWithRelationInput;
  }): Promise<RequestListResponse> {
    const { skip, take, where, orderBy } = params;

    const request = await this.prisma.borrowRequest.findMany({
      skip,
      take,
      where,
      orderBy: orderBy || { createdAt: 'desc' },
      select: {
        id: true,
        isRead: true,
        userId: true,
        createdAt: true,
        fullName: true,
        studentId: true,
        phone: true,
        updatedAt: true,
        email: true,
        educationLevel: true,
        requestCode: true,
        idCardImage: true,
        status: true,
        equipmentDetail: true,
        labBookingDetails: true,
      },
    });

    return { request };
  }

  async getRequestById(requestId: string, userId?: string) {
    const request = await this.prisma.borrowRequest.findFirst({
      where: { id: requestId, userId },
      select: {
        id: true,
        isRead: true,
        userId: true,
        createdAt: true,
        fullName: true,
        studentId: true,
        phone: true,
        email: true,
        educationLevel: true,
        requestCode: true,
        idCardImage: true,
        status: true,
        equipmentDetail: {
          select: {
            id: true,
            createdAt: true,
            updatedAt: true,
            subjectId: true,
            purpose: true,
            teacherId: true,
            additionalItems: true,
            status: true,
            equipmentBookings: {
              select: {
                equipmentId: true,
                equipmentTagId: true,
                bookingDate: true,
                returnDate: true,
                equipmentTag: true,
              },
            },
            equipmentRequestItems: {
              select: {
                id: true,
                detailId: true,
                equipmentId: true,
                quantity: true,
                borrowDate: true,
                returnDate: true,
                equipment: true,
              },
            },
            equipmentSetRequestItems: {
              select: {
                id: true,
                detailId: true,
                equipmentSetId: true,
                quantity: true,
                borrowDate: true,
                returnDate: true,
                equipmentSet: {
                  select: {
                    id: true,
                    title: true,
                    mainImage: true,
                    equipmentSetItems: {
                      select: {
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
          },
        },
        labBookingDetails: {
          select: {
            id: true,
            createdAt: true,
            updatedAt: true,
            subjectId: true,
            teacherId: true,
            usageDetails: true,
            memberNames: true,
            status: true,
            labBookings: {
              select: {
                id: true,
                bookingDate: true,
                slot: true,
                status: true,
                laboratoryId: true,
                laboratory: true,
              },
            },
          },
        },
      },
    });

    if (!request) {
      throw new NotFoundException('ไม่พบคำขอนี้');
    }

    const equipmentDetailData = request.equipmentDetail;
    const labDetailData = request.labBookingDetails;

    const getSubjectLabel = async (id: string) => {
      const course = await this.courseService.findById(id);
      return course
        ? { code: course.code, label: course.label }
        : 'ไม่พบข้อมูลรายวิชา';
    };

    const getTeacherDetail = (id: string) => this.userService.findTeacher(id);

    const formatEquipmentDetail = async () => {
      if (!equipmentDetailData) return null;

      const { equipmentRequestItems, equipmentSetRequestItems, ...detail } =
        equipmentDetailData;

      const getBookedTags = (
        equipmentId: string,
        borrowDate: Date,
        returnDate: Date,
      ) => {
        const tags = detail.equipmentBookings
          .filter(
            (booking) =>
              booking.equipmentId === equipmentId &&
              booking.bookingDate.getTime() === borrowDate.getTime() &&
              booking.returnDate.getTime() === returnDate.getTime(),
          )
          .map((booking) => booking.equipmentTag);
        return [...new Map(tags.map((tag) => [tag.id, tag])).values()];
      };

      const { equipmentEntity } = await generateEquipmentEntity({
        prisma: this.prisma,
        equipmentItems: equipmentRequestItems.map((item) => ({
          ...item,
          equipment: {
            ...item.equipment,
            equipmentTags: getBookedTags(
              item.equipmentId,
              item.borrowDate,
              item.returnDate,
            ),
          },
        })),
        equipmentSetItems: equipmentSetRequestItems.map((item) => ({
          ...item,
          equipmentSet: {
            ...item.equipmentSet,
            equipmentSetItems: item.equipmentSet.equipmentSetItems.map(
              (setItem) => ({
                ...setItem,
                equipment: {
                  ...setItem.equipment,
                  equipmentTags: getBookedTags(
                    setItem.equipment.id,
                    item.borrowDate,
                    item.returnDate,
                  ),
                },
              }),
            ),
          },
        })),
      });

      const { equipmentBookings, ...detailData } = detail;

      return {
        ...detailData,
        teacherDetail: await getTeacherDetail(detailData.teacherId),
        subjectDetail: await getSubjectLabel(detail.subjectId),
        equipmentEntity,
      };
    };

    const equipmentDetail = await formatEquipmentDetail();

    const labDetail = labDetailData
      ? {
          ...labDetailData,
          teacherDetail: await getTeacherDetail(labDetailData.teacherId),
          subjectDetail: await getSubjectLabel(labDetailData.subjectId),
          labBookings: mergeBookings(labDetailData.labBookings).map((b) => ({
            ...b,
            bookingDate: formatDateThaiFull(b.bookingDate),
          })),
        }
      : null;

    const {
      equipmentDetail: _ed,
      labBookingDetails: _ld,
      ...requestData
    } = request;

    return {
      request: {
        ...requestData,
        createdAt: formatDateToDDMMYY(request.createdAt),
      },
      equipmentDetail,
      labDetail,
    };
  }

  async requestCount(where?: Prisma.BorrowRequestWhereInput) {
    return await this.prisma.borrowRequest.count({ where });
  }

  async getMyPaginatedRequests(userId: string, query: GetRequestsQueryDto) {
    return this.getPaginatedRequests({ ...query, userId });
  }

  async getPaginatedRequests(query: GetRequestsQueryDto & { userId?: string }) {
    const {
      page = 1,
      limit = 10,
      search,
      status,
      type,
      subjectId,
      teacherId,
      orderByDate = 'desc',
      userId,
    } = query;
    const skip = (page - 1) * limit;

    const andConditions: Prisma.BorrowRequestWhereInput[] = [];

    if (search) {
      andConditions.push({
        OR: [
          { fullName: { contains: search, mode: 'insensitive' } },
          { studentId: { contains: search, mode: 'insensitive' } },
        ],
      });
    }

    if (type === 'equipment') {
      andConditions.push({ equipmentDetail: { isNot: null } });
    } else if (type === 'lab') {
      andConditions.push({ labBookingDetails: { isNot: null } });
    }

    // 3. Status condition
    if (status) {
      const statusConditions: Prisma.BorrowRequestWhereInput[] = [];

      const isEqStatus = Object.values(EquipmentStatus).includes(status as any);
      const isLabStatus = Object.values(LabStatus).includes(status as any);

      if (isEqStatus) {
        statusConditions.push({
          equipmentDetail: { status: status as EquipmentStatus },
        });
      }
      if (isLabStatus) {
        statusConditions.push({
          labBookingDetails: { status: status as LabStatus },
        });
      }

      if (statusConditions.length > 0) {
        andConditions.push({ OR: statusConditions });
      } else {
        // If status invalid for both, return nothing
        andConditions.push({ id: 'none' });
      }
    }

    // 4. SubjectId condition
    if (subjectId && subjectId.length > 0) {
      andConditions.push({
        OR: [
          { equipmentDetail: { subjectId: { in: subjectId } } },
          { labBookingDetails: { subjectId: { in: subjectId } } },
        ],
      });
    }

    // 5. TeacherId condition
    if (teacherId && teacherId.length > 0) {
      andConditions.push({
        OR: [
          { equipmentDetail: { teacherId: { in: teacherId } } },
          { labBookingDetails: { teacherId: { in: teacherId } } },
        ],
      });
    }

    // 6. UserId condition
    if (userId) {
      andConditions.push({ userId });
    }

    const where: Prisma.BorrowRequestWhereInput = {
      AND: andConditions,
    };

    const [requests, totalCount] = await Promise.all([
      this.getRequests({
        skip,
        take: limit,
        where,
        orderBy: { createdAt: orderByDate },
      }),
      this.requestCount(where),
    ]);

    const data = await Promise.all(
      requests.request.map(async (req) => {
        const isEquipment = !!req.equipmentDetail;
        const hasLab = !!req.labBookingDetails;
        const requestType =
          isEquipment && hasLab
            ? 'ยืมอุปกรณ์ , จองห้อง'
            : isEquipment
              ? 'ยืมอุปกรณ์'
              : hasLab
                ? 'จองห้อง'
                : 'ไม่ระบุ';

        const enrichDetail = async <
          T extends {
            subjectId: string;
            teacherId: string;
            createdAt: Date;
            updatedAt: Date;
          },
        >(
          detail: T | null,
        ) => {
          if (!detail) return null;
          const [course, teacher] = await Promise.all([
            this.courseService.findById(detail.subjectId),
            this.userService.findTeacher(detail.teacherId),
          ]);

          return {
            ...detail,
            createdAt: formatDateToDDMMYY(detail.createdAt),
            updatedAt: formatDateToDDMMYY(detail.updatedAt),
            subject: {
              subjectId: detail.subjectId,
              sujectCode: course?.code || 'ไม่พบวิชา',
            },
            teacher: {
              teacherId: detail.teacherId,
              teacherName: teacher?.name || 'ไม่พบอาจารย์',
            },
          };
        };
        const [equipmentDetail, labDetail] = await Promise.all([
          enrichDetail(req.equipmentDetail),
          enrichDetail(req.labBookingDetails),
        ]);

        return {
          id: req.id,
          isRead: req.isRead,
          requestCode: req.requestCode,
          email: req.email,
          phone: req.phone,
          updatedAt: req.updatedAt.toISOString(),
          createdAtTimestamp: req.createdAt.getTime(),
          status: req.status,
          requestType,
          equipmentDetail,
          labDetail,
          borrower: req.fullName,
          createdAt: formatDateToDDMMYY(req.createdAt),
        };
      }),
    );

    return {
      data,
      meta: {
        totalCount,
        page,
        totalPage: Math.ceil(totalCount / limit),
      },
    };
  }
}
