-- RedefineTables
PRAGMA defer_foreign_keys=ON;
PRAGMA foreign_keys=OFF;
CREATE TABLE "new_Assignment" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "courseId" TEXT,
    "lessonId" TEXT,
    "title" TEXT NOT NULL,
    "description" TEXT NOT NULL DEFAULT '',
    "contest" TEXT NOT NULL,
    "mode" TEXT NOT NULL DEFAULT 'DRILL',
    "kind" TEXT NOT NULL DEFAULT 'DRILL',
    "topicFilter" TEXT NOT NULL DEFAULT '',
    "timeLimitSec" INTEGER,
    "problemCount" INTEGER NOT NULL DEFAULT 10,
    "scoringPackId" TEXT,
    "publishState" TEXT NOT NULL DEFAULT 'DRAFT',
    "randomFromBank" BOOLEAN NOT NULL DEFAULT true,
    "dueAt" DATETIME,
    "sourceYear" INTEGER,
    "sourceMeet" TEXT NOT NULL DEFAULT '',
    "allowPartial" BOOLEAN NOT NULL DEFAULT false,
    "createdById" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "Assignment_courseId_fkey" FOREIGN KEY ("courseId") REFERENCES "Course" ("id") ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT "Assignment_lessonId_fkey" FOREIGN KEY ("lessonId") REFERENCES "Lesson" ("id") ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT "Assignment_scoringPackId_fkey" FOREIGN KEY ("scoringPackId") REFERENCES "ScoringPack" ("id") ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT "Assignment_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "User" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);
INSERT INTO "new_Assignment" ("allowPartial", "contest", "courseId", "createdAt", "createdById", "description", "dueAt", "id", "kind", "lessonId", "mode", "problemCount", "publishState", "randomFromBank", "scoringPackId", "sourceMeet", "sourceYear", "timeLimitSec", "title", "topicFilter", "updatedAt") SELECT "allowPartial", "contest", "courseId", "createdAt", "createdById", "description", "dueAt", "id", "kind", "lessonId", "mode", "problemCount", "publishState", "randomFromBank", "scoringPackId", "sourceMeet", "sourceYear", "timeLimitSec", "title", "topicFilter", "updatedAt" FROM "Assignment";
DROP TABLE "Assignment";
ALTER TABLE "new_Assignment" RENAME TO "Assignment";
CREATE TABLE "new_ProblemBankItem" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "courseId" TEXT NOT NULL,
    "contest" TEXT NOT NULL,
    "topic" TEXT NOT NULL DEFAULT '',
    "subtopic" TEXT NOT NULL DEFAULT '',
    "difficulty" INTEGER NOT NULL DEFAULT 3,
    "promptMd" TEXT NOT NULL,
    "answerType" TEXT NOT NULL DEFAULT 'MULTIPLE_CHOICE',
    "canonicalAnswer" TEXT NOT NULL DEFAULT '',
    "interactionJson" TEXT NOT NULL DEFAULT '{}',
    "solutionMd" TEXT NOT NULL DEFAULT '',
    "wikiMd" TEXT NOT NULL DEFAULT '',
    "wikiRewriteCount" INTEGER NOT NULL DEFAULT 0,
    "rubricHints" TEXT NOT NULL DEFAULT '',
    "tolerance" REAL NOT NULL DEFAULT 0.01,
    "tagsJson" TEXT NOT NULL DEFAULT '[]',
    "imageRelsJson" TEXT NOT NULL DEFAULT '[]',
    "stemGroupId" TEXT NOT NULL DEFAULT '',
    "sourceProblemNumbers" TEXT NOT NULL DEFAULT '',
    "sourceYear" INTEGER,
    "sourceMeet" TEXT NOT NULL DEFAULT '',
    "status" TEXT NOT NULL DEFAULT 'DRAFT',
    "authorId" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "ProblemBankItem_courseId_fkey" FOREIGN KEY ("courseId") REFERENCES "Course" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "ProblemBankItem_authorId_fkey" FOREIGN KEY ("authorId") REFERENCES "User" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);
INSERT INTO "new_ProblemBankItem" ("answerType", "authorId", "canonicalAnswer", "contest", "createdAt", "difficulty", "id", "imageRelsJson", "interactionJson", "promptMd", "rubricHints", "solutionMd", "sourceMeet", "sourceProblemNumbers", "sourceYear", "status", "stemGroupId", "subtopic", "tagsJson", "tolerance", "topic", "updatedAt", "wikiMd", "wikiRewriteCount") SELECT "answerType", "authorId", "canonicalAnswer", "contest", "createdAt", "difficulty", "id", "imageRelsJson", "interactionJson", "promptMd", "rubricHints", "solutionMd", "sourceMeet", "sourceProblemNumbers", "sourceYear", "status", "stemGroupId", "subtopic", "tagsJson", "tolerance", "topic", "updatedAt", "wikiMd", "wikiRewriteCount" FROM "ProblemBankItem";
DROP TABLE "ProblemBankItem";
ALTER TABLE "new_ProblemBankItem" RENAME TO "ProblemBankItem";
CREATE INDEX "ProblemBankItem_courseId_contest_status_idx" ON "ProblemBankItem"("courseId", "contest", "status");
CREATE INDEX "ProblemBankItem_contest_status_idx" ON "ProblemBankItem"("contest", "status");
PRAGMA foreign_keys=ON;
PRAGMA defer_foreign_keys=OFF;

-- CreateIndex
CREATE INDEX "AttemptSession_userId_status_idx" ON "AttemptSession"("userId", "status");

-- CreateIndex
CREATE INDEX "AttemptSession_contest_status_idx" ON "AttemptSession"("contest", "status");

