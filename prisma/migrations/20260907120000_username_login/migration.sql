-- Ditch email. Login identity is username (local-part of any old email).
PRAGMA foreign_keys=OFF;
CREATE TABLE "new_User" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "username" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "passwordHash" TEXT NOT NULL,
    "role" TEXT NOT NULL DEFAULT 'STUDENT',
    "active" BOOLEAN NOT NULL DEFAULT true,
    "xp" INTEGER NOT NULL DEFAULT 0,
    "level" INTEGER NOT NULL DEFAULT 1,
    "bestStreak" INTEGER NOT NULL DEFAULT 0,
    "totalCorrect" INTEGER NOT NULL DEFAULT 0,
    "loginCount" INTEGER NOT NULL DEFAULT 0,
    "prefsJson" TEXT NOT NULL DEFAULT '{}',
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL
);
INSERT INTO "new_User" (
    "id", "username", "name", "passwordHash", "role", "active",
    "xp", "level", "bestStreak", "totalCorrect", "loginCount", "prefsJson",
    "createdAt", "updatedAt"
)
SELECT
    "id",
    CASE
      WHEN instr("email", '@') > 1 THEN substr("email", 1, instr("email", '@') - 1)
      ELSE lower("email")
    END,
    "name", "passwordHash", "role", "active",
    "xp", "level", "bestStreak", "totalCorrect", "loginCount", "prefsJson",
    "createdAt", "updatedAt"
FROM "User";
DROP TABLE "User";
ALTER TABLE "new_User" RENAME TO "User";
CREATE UNIQUE INDEX "User_username_key" ON "User"("username");
PRAGMA foreign_key_check;
PRAGMA foreign_keys=ON;
