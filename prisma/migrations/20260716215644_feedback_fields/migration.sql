/*
  Warnings:

  - You are about to drop the column `adminNote` on the `SiteFeedback` table. All the data in the column will be lost.

*/
-- RedefineTables
PRAGMA defer_foreign_keys=ON;
PRAGMA foreign_keys=OFF;
CREATE TABLE "new_SiteFeedback" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "reporterId" TEXT,
    "status" TEXT NOT NULL DEFAULT 'OPEN',
    "severity" TEXT NOT NULL DEFAULT 'BUG',
    "title" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "pageUrl" TEXT NOT NULL DEFAULT '',
    "courseId" TEXT,
    "assignmentId" TEXT,
    "problemId" TEXT,
    "answerType" TEXT,
    "promptPreview" TEXT NOT NULL DEFAULT '',
    "screenshotRel" TEXT,
    "userAgent" TEXT NOT NULL DEFAULT '',
    "clientContext" TEXT NOT NULL DEFAULT '{}',
    "instructorNote" TEXT NOT NULL DEFAULT '',
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    "resolvedAt" DATETIME,
    CONSTRAINT "SiteFeedback_reporterId_fkey" FOREIGN KEY ("reporterId") REFERENCES "User" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);
INSERT INTO "new_SiteFeedback" ("createdAt", "description", "id", "pageUrl", "reporterId", "resolvedAt", "severity", "status", "title", "updatedAt") SELECT "createdAt", "description", "id", "pageUrl", "reporterId", "resolvedAt", "severity", "status", "title", "updatedAt" FROM "SiteFeedback";
DROP TABLE "SiteFeedback";
ALTER TABLE "new_SiteFeedback" RENAME TO "SiteFeedback";
PRAGMA foreign_keys=ON;
PRAGMA defer_foreign_keys=OFF;
