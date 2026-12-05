"use server";

import { createHash, randomBytes } from "crypto";
import bcrypt from "bcryptjs";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/db";
import { requireInstructor, requireUser } from "@/lib/session";
import { logAudit } from "@/lib/usage";
import { parseContest } from "@/lib/contests";
import { normalizeUsername } from "@/lib/username";

function hashToken(token: string) {
  return createHash("sha256").update(token).digest("hex");
}

export async function updateOwnProfile(formData: FormData): Promise<void> {
  const user = await requireUser();
  const name = String(formData.get("name") || "").trim();
  if (!name) return;
  await prisma.user.update({
    where: { id: user.id },
    data: { name },
  });
  revalidatePath("/app/account");
}

export async function changeOwnPassword(formData: FormData): Promise<void> {
  const user = await requireUser();
  const current = String(formData.get("currentPassword") || "");
  const next = String(formData.get("newPassword") || "");
  const confirm = String(formData.get("confirmPassword") || "");
  if (next.length < 6 || next !== confirm) return;

  const row = await prisma.user.findUnique({ where: { id: user.id } });
  if (!row) return;
  const ok = await bcrypt.compare(current, row.passwordHash);
  if (!ok) return;

  await prisma.user.update({
    where: { id: user.id },
    data: { passwordHash: await bcrypt.hash(next, 10) },
  });
  await logAudit(user.id, "change_own_password", user.id);
  revalidatePath("/app/account");
}

export async function requestPasswordReset(usernameRaw: string) {
  const username = normalizeUsername(usernameRaw);
  if (!username) return { error: "Enter your username" };
  const user = await prisma.user.findUnique({ where: { username } });
  // Same message either way — do not leak whether the account exists.
  if (!user || !user.active) {
    return {
      ok: true,
      message:
        "If that username is on a team, your coach will see a reset request.",
    };
  }

  await prisma.passwordResetRequest.updateMany({
    where: { userId: user.id, status: "PENDING" },
    data: { status: "CANCELLED" },
  });
  await prisma.passwordResetRequest.create({
    data: { userId: user.id, status: "PENDING" },
  });
  await logAudit(user.id, "password_reset_requested", user.id);
  return {
    ok: true,
    message:
      "If that username is on a team, your coach will see a reset request.",
  };
}

export async function issueResetLink(userId: string) {
  const staff = await requireInstructor();
  const user = await prisma.user.findUnique({ where: { id: userId } });
  if (!user) return { error: "User not found" };

  const token = randomBytes(24).toString("hex");
  await prisma.passwordResetToken.create({
    data: {
      userId,
      tokenHash: hashToken(token),
      expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000),
    },
  });
  await prisma.passwordResetRequest.updateMany({
    where: { userId, status: "PENDING" },
    data: { status: "FULFILLED", fulfilledAt: new Date() },
  });
  await logAudit(staff.id, "issue_password_reset_link", userId);
  revalidatePath("/instructor/students");
  revalidatePath("/admin/users");
  return { ok: true, token };
}

export async function redeemResetToken(token: string, newPassword: string) {
  if (newPassword.length < 6) {
    return { error: "Password must be at least 6 characters" };
  }
  const tokenHash = hashToken(token);
  const row = await prisma.passwordResetToken.findUnique({
    where: { tokenHash },
  });
  if (!row || row.usedAt || row.expiresAt.getTime() < Date.now()) {
    return { error: "This reset link is invalid or expired" };
  }
  await prisma.user.update({
    where: { id: row.userId },
    data: { passwordHash: await bcrypt.hash(newPassword, 10) },
  });
  await prisma.passwordResetToken.update({
    where: { id: row.id },
    data: { usedAt: new Date() },
  });
  await logAudit(row.userId, "redeem_password_reset", row.userId);
  return { ok: true };
}

export async function joinCourseWithCode(formData: FormData): Promise<void> {
  const user = await requireUser();
  const code = String(formData.get("joinCode") || "")
    .trim()
    .toUpperCase();
  if (!code) return;
  const course = await prisma.course.findUnique({ where: { joinCode: code } });
  if (!course) return;
  const { enabledContests, parseCourseSettings } = await import(
    "@/lib/course-settings"
  );
  const hosted = enabledContests(parseCourseSettings(course.settingsJson));
  const signupsJson =
    hosted.length === 1 ? JSON.stringify(hosted) : undefined;
  await prisma.enrollment.upsert({
    where: { userId_courseId: { userId: user.id, courseId: course.id } },
    update: {},
    create: {
      userId: user.id,
      courseId: course.id,
      ...(signupsJson ? { contestSignupsJson: signupsJson } : {}),
    },
  });
  revalidatePath("/app/account");
  revalidatePath("/app");
}

export async function consumeResetRedirect() {
  redirect("/login");
}

export async function saveStudentContestSignups(
  formData: FormData
): Promise<void> {
  const user = await requireUser();
  const courseId = String(formData.get("courseId") || "");
  if (!courseId) return;
  const raw = String(formData.get("contests") || "");
  const ids = raw
    .split(",")
    .map((s) => parseContest(s.trim()))
    .filter((x): x is NonNullable<typeof x> => !!x);
  const row = await prisma.enrollment.findUnique({
    where: { userId_courseId: { userId: user.id, courseId } },
  });
  if (!row) return;
  await prisma.enrollment.update({
    where: { id: row.id },
    data: { contestSignupsJson: JSON.stringify(ids) },
  });
  await logAudit(user.id, "contest_signup", courseId, { contests: ids });
  revalidatePath("/app", "layout");
  revalidatePath("/app/contests", "page");
  revalidatePath("/app/practice-tests", "page");
  revalidatePath("/app/account", "page");
  revalidatePath("/app/classwork", "page");
  revalidatePath("/instructor/students");
}
