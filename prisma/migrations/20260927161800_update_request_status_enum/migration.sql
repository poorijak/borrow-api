-- AlterEnum
BEGIN;
CREATE TYPE "RequestStatus_new" AS ENUM ('pending_teacher', 'pending_staff', 'approved', 'in_progress', 'completed', 'rejected', 'partially_approved', 'canceled');
ALTER TABLE "public"."BorrowRequest" ALTER COLUMN "status" DROP DEFAULT;
ALTER TABLE "BorrowRequest" ALTER COLUMN "status" TYPE "RequestStatus_new" USING ("status"::text::"RequestStatus_new");
ALTER TYPE "RequestStatus" RENAME TO "RequestStatus_old";
ALTER TYPE "RequestStatus_new" RENAME TO "RequestStatus";
DROP TYPE "public"."RequestStatus_old";
ALTER TABLE "BorrowRequest" ALTER COLUMN "status" SET DEFAULT 'pending_teacher';
COMMIT;

-- AlterTable
ALTER TABLE "BorrowRequest" ALTER COLUMN "status" SET DEFAULT 'pending_teacher';
