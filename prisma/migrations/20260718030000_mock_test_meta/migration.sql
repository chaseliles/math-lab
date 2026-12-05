-- AlterTable
ALTER TABLE "AttemptSession" ADD COLUMN "metaJson" TEXT NOT NULL DEFAULT '{}';

-- AlterTable
ALTER TABLE "AttemptAnswer" ADD COLUMN "voided" BOOLEAN NOT NULL DEFAULT false;
