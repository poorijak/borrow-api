-- AlterEnum
BEGIN;
CREATE TYPE "EquipmentStatus_new" AS ENUM ('pending_teacher', 'pending_staff', 'approved', 'rejected', 'expired', 'picked_up', 'overDue', 'returned');
ALTER TABLE "public"."EquipmentBooking" ALTER COLUMN "status" DROP DEFAULT;
ALTER TABLE "public"."EquipmentDetail" ALTER COLUMN "status" DROP DEFAULT;
ALTER TABLE "EquipmentBooking" ALTER COLUMN "status" TYPE "EquipmentStatus_new" USING ("status"::text::"EquipmentStatus_new");
ALTER TABLE "EquipmentDetail" ALTER COLUMN "status" TYPE "EquipmentStatus_new" USING ("status"::text::"EquipmentStatus_new");
ALTER TYPE "EquipmentStatus" RENAME TO "EquipmentStatus_old";
ALTER TYPE "EquipmentStatus_new" RENAME TO "EquipmentStatus";
DROP TYPE "public"."EquipmentStatus_old";
ALTER TABLE "EquipmentBooking" ALTER COLUMN "status" SET DEFAULT 'pending_teacher';
ALTER TABLE "EquipmentDetail" ALTER COLUMN "status" SET DEFAULT 'pending_teacher';
COMMIT;

-- AlterTable
ALTER TABLE "EquipmentBooking" DROP COLUMN "staffApprovedAt",
DROP COLUMN "staffId",
DROP COLUMN "staffRejectedAt",
DROP COLUMN "teacherApprovedAt",
DROP COLUMN "teacherId",
DROP COLUMN "teacherRejectedAt",
ALTER COLUMN "status" SET DEFAULT 'pending_teacher';

-- AlterTable
ALTER TABLE "EquipmentDetail" DROP COLUMN "approvedAt",
DROP COLUMN "approvedById",
DROP COLUMN "rejectedAt",
DROP COLUMN "rejectedById",
ADD COLUMN     "staffApprovedAt" TIMESTAMP(3),
ADD COLUMN     "staffId" TEXT,
ADD COLUMN     "staffRejectedAt" TIMESTAMP(3),
ADD COLUMN     "teacherApprovedAt" TIMESTAMP(3),
ADD COLUMN     "teacherRejectedAt" TIMESTAMP(3),
ALTER COLUMN "status" SET DEFAULT 'pending_teacher';

-- AlterTable
ALTER TABLE "LabBooking" DROP COLUMN "staffApprovedAt",
DROP COLUMN "staffId",
DROP COLUMN "staffRejectedAt",
DROP COLUMN "teacherApprovedAt",
DROP COLUMN "teacherId",
DROP COLUMN "teacherRejectedAt";

-- AlterTable
ALTER TABLE "LabBookingDetail" ADD COLUMN     "staffApprovedAt" TIMESTAMP(3),
ADD COLUMN     "staffId" TEXT,
ADD COLUMN     "staffRejectedAt" TIMESTAMP(3),
ADD COLUMN     "teacherApprovedAt" TIMESTAMP(3),
ADD COLUMN     "teacherRejectedAt" TIMESTAMP(3);
