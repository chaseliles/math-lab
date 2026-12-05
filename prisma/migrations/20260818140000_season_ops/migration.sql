-- AlterTable
ALTER TABLE "Course" ADD COLUMN "coachInviteCode" TEXT NOT NULL DEFAULT '';

-- AlterTable
ALTER TABLE "Assignment" ADD COLUMN "kind" TEXT NOT NULL DEFAULT 'DRILL';
ALTER TABLE "Assignment" ADD COLUMN "dueAt" DATETIME;
ALTER TABLE "Assignment" ADD COLUMN "sourceYear" INTEGER;
ALTER TABLE "Assignment" ADD COLUMN "sourceMeet" TEXT NOT NULL DEFAULT '';
ALTER TABLE "Assignment" ADD COLUMN "allowPartial" BOOLEAN NOT NULL DEFAULT 0;
ALTER TABLE "Assignment" ADD COLUMN "createdById" TEXT;

-- CreateTable
CREATE TABLE "MeetEvent" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "courseId" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "level" TEXT NOT NULL DEFAULT 'Other',
    "meetAt" DATETIME NOT NULL,
    "notes" TEXT NOT NULL DEFAULT '',
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "MeetEvent_courseId_fkey" FOREIGN KEY ("courseId") REFERENCES "Course" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "ContestTeam" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "courseId" TEXT NOT NULL,
    "contest" TEXT NOT NULL,
    "name" TEXT NOT NULL DEFAULT 'Varsity',
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "ContestTeam_courseId_fkey" FOREIGN KEY ("courseId") REFERENCES "Course" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "ContestTeamMember" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "teamId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "slot" INTEGER NOT NULL DEFAULT 1,
    CONSTRAINT "ContestTeamMember_teamId_fkey" FOREIGN KEY ("teamId") REFERENCES "ContestTeam" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "ContestTeamMember_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "PasswordResetRequest" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "userId" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'PENDING',
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "fulfilledAt" DATETIME,
    CONSTRAINT "PasswordResetRequest_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "PasswordResetToken" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "userId" TEXT NOT NULL,
    "tokenHash" TEXT NOT NULL,
    "expiresAt" DATETIME NOT NULL,
    "usedAt" DATETIME,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "PasswordResetToken_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateIndex
CREATE INDEX "MeetEvent_courseId_meetAt_idx" ON "MeetEvent"("courseId", "meetAt");

-- CreateIndex
CREATE UNIQUE INDEX "ContestTeam_courseId_contest_name_key" ON "ContestTeam"("courseId", "contest", "name");

-- CreateIndex
CREATE UNIQUE INDEX "ContestTeamMember_teamId_userId_key" ON "ContestTeamMember"("teamId", "userId");

-- CreateIndex
CREATE INDEX "ContestTeamMember_userId_idx" ON "ContestTeamMember"("userId");

-- CreateIndex
CREATE INDEX "PasswordResetRequest_userId_status_idx" ON "PasswordResetRequest"("userId", "status");

-- CreateIndex
CREATE UNIQUE INDEX "PasswordResetToken_tokenHash_key" ON "PasswordResetToken"("tokenHash");
