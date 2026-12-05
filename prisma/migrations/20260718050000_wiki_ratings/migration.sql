-- AlterTable
ALTER TABLE "ProblemBankItem" ADD COLUMN "wikiRewriteCount" INTEGER NOT NULL DEFAULT 0;

-- CreateTable
CREATE TABLE "WikiRating" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "problemId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "stars" INTEGER NOT NULL,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "WikiRating_problemId_fkey" FOREIGN KEY ("problemId") REFERENCES "ProblemBankItem" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "WikiRating_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateIndex
CREATE INDEX "WikiRating_problemId_idx" ON "WikiRating"("problemId");

-- CreateIndex
CREATE UNIQUE INDEX "WikiRating_problemId_userId_key" ON "WikiRating"("problemId", "userId");
