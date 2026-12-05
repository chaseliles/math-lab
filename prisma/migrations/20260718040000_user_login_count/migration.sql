-- AlterTable
ALTER TABLE "User" ADD COLUMN "loginCount" INTEGER NOT NULL DEFAULT 0;

-- Existing accounts are not "new" — only future signups / first logins count as new
UPDATE "User" SET "loginCount" = 4 WHERE "loginCount" = 0;
