-- AlterTable
ALTER TABLE "Shortcut" ADD COLUMN "sourceQuery" TEXT NOT NULL DEFAULT '';
ALTER TABLE "Shortcut" ADD COLUMN "pendingReview" BOOLEAN NOT NULL DEFAULT false;
