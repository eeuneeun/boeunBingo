-- CreateEnum
CREATE TYPE "ReportKind" AS ENUM ('USER', 'ROOM');

-- AlterTable
ALTER TABLE "Report" ADD COLUMN     "kind" "ReportKind" NOT NULL DEFAULT 'USER';
