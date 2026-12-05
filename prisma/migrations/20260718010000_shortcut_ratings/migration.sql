-- CreateTable
CREATE TABLE "ShortcutRating" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "shortcutId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "stars" INTEGER NOT NULL,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "ShortcutRating_shortcutId_fkey" FOREIGN KEY ("shortcutId") REFERENCES "Shortcut" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "ShortcutRating_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateIndex
CREATE INDEX "ShortcutRating_shortcutId_idx" ON "ShortcutRating"("shortcutId");

-- CreateIndex
CREATE UNIQUE INDEX "ShortcutRating_shortcutId_userId_key" ON "ShortcutRating"("shortcutId", "userId");
