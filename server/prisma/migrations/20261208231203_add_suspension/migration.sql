-- AlterTable
ALTER TABLE "User" ADD COLUMN     "lastSuspendedAt" TIMESTAMP(3),
ADD COLUMN     "suspendedUntil" TIMESTAMP(3);
