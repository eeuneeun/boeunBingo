/*
  Warnings:

  - The values [USER,ROOM] on the enum `ReportKind` will be removed. If these variants are still used in the database, this will fail.
  - You are about to drop the column `reason` on the `Report` table. All the data in the column will be lost.

*/
-- AlterEnum
BEGIN;
CREATE TYPE "ReportKind_new" AS ENUM ('NICKNAME', 'CHAT', 'OTHER');
ALTER TABLE "public"."Report" ALTER COLUMN "kind" DROP DEFAULT;
ALTER TABLE "Report" ALTER COLUMN "kind" TYPE "ReportKind_new" USING ("kind"::text::"ReportKind_new");
ALTER TYPE "ReportKind" RENAME TO "ReportKind_old";
ALTER TYPE "ReportKind_new" RENAME TO "ReportKind";
DROP TYPE "public"."ReportKind_old";
ALTER TABLE "Report" ALTER COLUMN "kind" SET DEFAULT 'OTHER';
COMMIT;

-- AlterTable
ALTER TABLE "Report" DROP COLUMN "reason",
ALTER COLUMN "kind" SET DEFAULT 'OTHER';
