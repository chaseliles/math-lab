-- RedefineTables
PRAGMA defer_foreign_keys=ON;
PRAGMA foreign_keys=OFF;
CREATE TABLE "new_ProblemBankItem" (
    "id" TEXT NOT NULL PRIMARY KEY,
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
    CONSTRAINT "ProblemBankItem_authorId_fkey" FOREIGN KEY ("authorId") REFERENCES "User" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);
INSERT INTO "new_ProblemBankItem" ("answerType", "authorId", "canonicalAnswer", "contest", "createdAt", "difficulty", "id", "imageRelsJson", "interactionJson", "promptMd", "rubricHints", "solutionMd", "sourceMeet", "sourceProblemNumbers", "sourceYear", "status", "stemGroupId", "subtopic", "tagsJson", "tolerance", "topic", "updatedAt") SELECT "answerType", "authorId", "canonicalAnswer", "contest", "createdAt", "difficulty", "id", "imageRelsJson", "interactionJson", "promptMd", "rubricHints", "solutionMd", "sourceMeet", "sourceProblemNumbers", "sourceYear", "status", "stemGroupId", "subtopic", "tagsJson", "tolerance", "topic", "updatedAt" FROM "ProblemBankItem";
DROP TABLE "ProblemBankItem";
ALTER TABLE "new_ProblemBankItem" RENAME TO "ProblemBankItem";
PRAGMA foreign_keys=ON;
PRAGMA defer_foreign_keys=OFF;
