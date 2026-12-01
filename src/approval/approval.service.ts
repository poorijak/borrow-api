import { ApprovalGateway } from './approval.gateway';
import { RequestGateway } from '@/request/request.gateway';
import {
  ForbiddenException,
  Injectable,
  NotFoundException,
  UnauthorizedException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { RequestStatus } from '@prisma/client';
import { PrismaService } from 'prisma/prisma.service';
import {
  formatDateThaiFull,
  formatDateToDDMMYY,
} from 'src/common/libs/formater/format.date';
import { mergeBookings } from 'src/laboratory/merge-bookings';
import { UserService } from 'src/user/user.service';
import { type UpdateApprovalDto } from './dto/update-approval.dto';
import { type AuthUser } from '@/types';
import { CourseService } from 'src/course/course.service';
import { generateEquipmentEntity } from '@/common/libs/generateEquipmentEntity';

type payloadType = {
  requestId: string;
  equipmentDetailId?: string;
  labDetailId?: string;
};

@Injectable()
export class ApprovalService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly jwt: JwtService,
    private readonly userService: UserService,
    private readonly courseService: CourseService,
    private readonly approvalGateway: ApprovalGateway,
    private readonly requestGateway: RequestGateway,
  ) {}
  async findRequest(token: string, currentUser: AuthUser) {
    let payload: payloadType;
    try {
      payload = await this.jwt.verifyAsync<payloadType>(token, {
        secret: process.env.JWT_APPROVAL_SECRET,
      });
    } catch (error: unknown) {
      const errorMessage =
        error instanceof Error ? error.message : 'Invalid token';
      throw new UnauthorizedException(errorMessage);
    }
    const { requestId, equipmentDetailId, labDetailId } = payload;

    if (!currentUser) {
      throw new UnauthorizedException('ไม่พบข้อมูลผู้ใช้จาก Session');
    }

    const request = await this.prisma.borrowRequest.findUnique({
      where: {
        id: requestId,
      },
      select: {
        id: true,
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
        equipmentDetail: true,
        labBookingDetails: true,
      },
    });

    if (!request) throw new NotFoundException('ไม่พบคำขอนี้');

    const isEquipmentOwner =
      request.equipmentDetail?.teacherId === currentUser.userId;

    const isLabOwner =
      request.labBookingDetails?.teacherId === currentUser.userId;

    const isModerater = await this.userService.checkIfModerater(
      currentUser.userId,
    );

    const canAccessEquipment = equipmentDetailId && isEquipmentOwner;
    const canAccessLab = labDetailId && isLabOwner;

    if (!canAccessEquipment && !canAccessLab && !isModerater) {
      throw new ForbiddenException('คุณไม่มีสิทธิ์เข้าถึงข้อมูลของคำขอนี้');
    }

    const equipmentDetailData = equipmentDetailId
      ? await this.prisma.equipmentDetail.findUnique({
          where: { id: equipmentDetailId },
          select: {
            id: true,
            subjectId: true,
            purpose: true,
            teacherId: true,
            additionalItems: true,
            status: true,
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
        })
      : null;

    const labDetailData = labDetailId
      ? await this.prisma.labBookingDetail.findUnique({
          where: { id: labDetailId },
          select: {
            id: true,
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
        })
      : null;

    const getSubjectLabel = async (id: string) => {
      const course = await this.courseService.findById(id);
      return course
        ? { code: course.code, label: course.label }
        : 'ไม่พบข้อมูลรายวิชา';
    };

    const getTeacherDetail = async (id: string) => {
      return this.userService.findTeacher(id);
    };

    const formatEquipmentDetail = async () => {
      if (!equipmentDetailData) return null;

      const { equipmentRequestItems, equipmentSetRequestItems, ...detail } =
        equipmentDetailData;

      const { equipmentEntity } = await generateEquipmentEntity({
        prisma: this.prisma,
        equipmentItems: equipmentRequestItems,
        equipmentSetItems: equipmentSetRequestItems,
      });

      return {
        ...detail,
        teacherDetail: await getTeacherDetail(detail.teacherId),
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
          labBookings: mergeBookings(
            labDetailData.labBookings,
          ).map((b) => ({
            ...b,
            bookingDate: formatDateThaiFull(b.bookingDate),
          })),
        }
      : null;

    const formatCreatedAt = formatDateToDDMMYY(request.createdAt);
    const {
      equipmentDetail: _ed,
      labBookingDetails: _ld,
      ...requestData
    } = request;

    return {
      request: {
        ...requestData,
        createdAt: formatCreatedAt,
      },
      equipmentDetail,
      labDetail,
    };
  }

  async updateSubRequestStatus(
    token: string,
    currentUser: AuthUser,
    { type, status, remark }: UpdateApprovalDto,
  ) {
    const payload: payloadType = await this.jwt.verifyAsync(token, {
      secret: process.env.JWT_APPROVAL_SECRET,
    });

    const isApprove = (status as string) === 'approved';
    const newStatus = isApprove ? 'pending_staff' : 'rejected';

    const { requestId } = payload;

    console.log(currentUser);

    const updatedRequest = await this.prisma.$transaction(async (tx) => {
      if ((type as string) === 'equipment') {
        const request = await this.prisma.equipmentDetail.findUnique({
          where: { requestId },
          include: { equipmentRequestItems: true },
        });

        if (!request) throw new NotFoundException('ไม่พบคำขอนี้');

        const isOwner = request.teacherId === currentUser.userId;
        const isModerater = await this.userService.checkIfModerater(
          currentUser.userId,
        );

        if (!isOwner && !isModerater) {
          throw new ForbiddenException('คุณไม่มีสิทธิ์จัดการคำขอนี้');
        }

        await tx.equipmentDetail.update({
          where: { requestId },
          data: {
            status: newStatus,
            teacherId: request.teacherId,
            teacherApprovedAt: isApprove ? new Date() : null,
            teacherRejectedAt: !isApprove ? new Date() : null,
            rejectReason: !isApprove ? remark : null,
            equipmentBookings: {
              updateMany: {
                where: {},
                data: {
                  status: newStatus,
                },
              },
            },
          },
        });
      } else {
        const request = await this.prisma.labBookingDetail.findUnique({
          where: { requestId },
        });

        if (!request) throw new NotFoundException('ไม่พบคำขอนี้');

        const isOwner = request.teacherId === currentUser.userId;
        const isModerater = await this.userService.checkIfModerater(
          currentUser.userId,
        );

        if (!isOwner && !isModerater) {
          throw new ForbiddenException('คุณไม่มีสิทธิ์จัดการคำขอนี้');
        }

        await tx.labBookingDetail.update({
          where: {
            requestId,
          },
          data: {
            status: newStatus,
            rejectReason: !isApprove ? remark : null,
            teacherApprovedAt: isApprove ? new Date() : null,
            teacherRejectedAt: !isApprove ? new Date() : null,
            labBookings: {
              updateMany: {
                where: {},
                data: {
                  status: newStatus,
                },
              },
            },
          },
        });
      }

      const request = await tx.borrowRequest.findUnique({
        where: {
          id: requestId,
        },
        include: {
          equipmentDetail: true,
          labBookingDetails: true,
        },
      });

      if (!request) {
        throw new NotFoundException('ไม่พบคำขอนี้');
      }

      let newParentStatus: RequestStatus;

      const activeStatus: string[] = [];

      if (request.labBookingDetails) {
        activeStatus.push(request.labBookingDetails.status);
      }

      if (request.equipmentDetail) {
        activeStatus.push(request.equipmentDetail.status);
      }

      const allReject = activeStatus.every((s) => s === 'rejected');
      const allPendingStaff = activeStatus.every((s) => s === 'pending_staff');
      const hasPendingStaff = activeStatus.some((s) => s === 'pending_staff');
      const hasReject = activeStatus.some((s) => s === 'rejected');
      const hasPendingTeacher = activeStatus.some(
        (s) => s === 'pending_teacher',
      );

      if (allReject) {
        newParentStatus = RequestStatus.rejected;
      } else if (hasPendingStaff && hasReject) {
        newParentStatus = RequestStatus.partially_approved;
      } else if (allPendingStaff) {
        newParentStatus = RequestStatus.pending_staff;
      } else if (hasPendingTeacher) {
        newParentStatus = RequestStatus.pending_teacher;
      } else {
        newParentStatus = RequestStatus.pending_staff;
      }

      return await tx.borrowRequest.update({
        where: {
          id: request.id,
        },
        data: {
          status: newParentStatus,
        },
      });
    });

    this.approvalGateway.notifyApprovalUpdated(updatedRequest.id);
    this.requestGateway.notifyRequestUpdated(updatedRequest.id);
    return updatedRequest;
  }
}
