"use server";

import { revalidatePath } from "next/cache";
import type { ContestType } from "@prisma/client";
import { prisma } from "@/lib/db";
import { requireInstructor } from "@/lib/session";
import { assertCanManageCourse } from "@/lib/course-access";
import { joinCode } from "@/lib/utils";
import { parseContest } from "@/lib/contests";
import { parseMeetLevel } from "@/lib/meets";
import { ensureVarsityTeam } from "@/lib/teams";
import { logAudit } from "@/lib/usage";

export async function createMeetEvent(formData: FormData): Promise<void> {
  const user = await requireInstructor();
  const courseId = String(formData.get("courseId") || "");
  const title = String(formData.get("title") || "").trim();
  const meetAt = new Date(String(formData.get("meetAt") || ""));
  if (!courseId || !title || Number.isNaN(meetAt.getTime())) return;
  await assertCanManageCourse(user, courseId);
  await prisma.meetEvent.create({
    data: {
      courseId,
      title,
      level: parseMeetLevel(String(formData.get("level") || "")),
      meetAt,
      notes: String(formData.get("notes") || "").trim(),
    },
  });
  revalidatePath("/instructor/meets");
  revalidatePath("/instructor/season");
  revalidatePath("/app");
}

export async function deleteMeetEvent(formData: FormData): Promise<void> {
  const user = await requireInstructor();
  const id = String(formData.get("id") || "");
  const row = await prisma.meetEvent.findUnique({ where: { id } });
  if (!row) return;
  await assertCanManageCourse(user, row.courseId);
  await prisma.meetEvent.delete({ where: { id } });
  revalidatePath("/instructor/meets");
  revalidatePath("/instructor/season");
}

export async function saveTeamLineup(formData: FormData) {
  const user = await requireInstructor();
  const courseId = String(formData.get("courseId") || "");
  const contest = parseContest(String(formData.get("contest") || ""));
  if (!courseId || !contest) return { error: "Course and contest required" };
  await assertCanManageCourse(user, courseId);
  const team = await ensureVarsityTeam(courseId, contest);
  const raw = String(formData.get("userIds") || "");
  const ids = raw
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
  await prisma.contestTeamMember.deleteMany({ where: { teamId: team.id } });
  if (ids.length) {
    await prisma.contestTeamMember.createMany({
      data: ids.map((userId, i) => ({
        teamId: team.id,
        userId,
        slot: i + 1,
      })),
    });
  }
  await logAudit(user.id, "save_team_lineup", team.id, { contest });
  revalidatePath("/instructor/teams");
  revalidatePath("/instructor/season");
  return { ok: true };
}

export async function rotateCoachInvite(formData: FormData): Promise<void> {
  const user = await requireInstructor();
  const courseId = String(formData.get("courseId") || "");
  await assertCanManageCourse(user, courseId);
  const code = `C-${joinCode()}`;
  await prisma.course.update({
    where: { id: courseId },
    data: { coachInviteCode: code },
  });
  revalidatePath("/instructor/courses");
  revalidatePath("/instructor/teams");
  revalidatePath("/instructor/season");
}

export async function joinAsCoach(formData: FormData): Promise<void> {
  const user = await requireInstructor();
  const code = String(formData.get("coachInviteCode") || "").trim();
  if (!code) return;
  const course = await prisma.course.findFirst({
    where: { coachInviteCode: code },
  });
  if (!course) return;
  await prisma.courseInstructor.upsert({
    where: { courseId_userId: { courseId: course.id, userId: user.id } },
    update: {},
    create: { courseId: course.id, userId: user.id, role: "COACH" },
  });
  revalidatePath("/instructor/courses");
}

export async function importRoster(formData: FormData): Promise<void> {
  const user = await requireInstructor();
  const courseId = String(formData.get("courseId") || "");
  const paste = String(formData.get("paste") || "");
  if (!courseId || !paste.trim()) return;
  await assertCanManageCourse(user, courseId);

  const bcrypt = (await import("bcryptjs")).default;
  const tempHash = await bcrypt.hash("mathlab123", 10);
  let created = 0;
  let enrolled = 0;
  for (const line of paste.split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const parts = trimmed.split(/[,\t;]/).map((s) => s.trim()).filter(Boolean);
    const { normalizeUsername, isValidUsername } = await import("@/lib/username");
    const handle = normalizeUsername(parts[parts.length - 1] || "");
    if (!isValidUsername(handle)) continue;
    const name =
      parts.slice(0, -1).join(" ").trim() || handle;
    let account = await prisma.user.findUnique({ where: { username: handle } });
    if (!account) {
      account = await prisma.user.create({
        data: {
          username: handle,
          name,
          passwordHash: tempHash,
          role: "STUDENT",
          requirePasswordChange: true,
        },
      });
      created += 1;
    }
    await prisma.enrollment.upsert({
      where: { userId_courseId: { userId: account.id, courseId } },
      update: {},
      create: { userId: account.id, courseId },
    });
    enrolled += 1;
  }
  await logAudit(user.id, "import_roster", courseId, { created, enrolled });
  revalidatePath("/instructor/students");
  revalidatePath("/instructor/assign");
}

export async function listCourseStudents(courseId: string) {
  return prisma.enrollment.findMany({
    where: { courseId },
    include: { user: { select: { id: true, name: true, username: true } } },
    orderBy: { user: { name: "asc" } },
  });
}
