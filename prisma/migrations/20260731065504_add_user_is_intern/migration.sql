-- AlterTable
-- isIntern: true = sinh viên thực tập, false = người lao động, NULL = chưa chọn (chờ hoàn thiện hồ sơ)
ALTER TABLE "User" ADD COLUMN     "isIntern" BOOLEAN;

-- Backfill cho các tài khoản đã tồn tại: suy ra loại từ prefix mã nhân viên.
-- Mã sinh viên thực tập có dạng U00001, mã người lao động là 00001.
UPDATE "User" SET "isIntern" = true  WHERE "employeeCode" ~ '^U[0-9]{5}$';
UPDATE "User" SET "isIntern" = false WHERE "employeeCode" ~ '^[0-9]{5}$';
