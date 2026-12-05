import { NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { logAudit } from "@/lib/usage";
import { assertCanViewStudentStaff } from "@/lib/course-access";

/**
 * Reset a user's password.
 * - ADMIN: any account
 * - INSTRUCTOR: students enrolled in a course they own or co-coach
 */
export async function POST(req: Request) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const role = session.user.role;
  if (role !== "ADMIN" && role !== "INSTRUCTOR") {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  let body: { userId?: string; password?: string };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  const userId = String(body.userId || "").trim();
  const password = String(body.password || "");

  if (!userId) {
    return NextResponse.json({ error: "userId required" }, { status: 400 });
  }
  if (password.length < 6) {
    return NextResponse.json(
      { error: "Password must be at least 6 characters" },
      { status: 400 }
    );
  }

  const target = await prisma.user.findUnique({
    where: { id: userId },
    select: { id: true, username: true, name: true, role: true, active: true },
  });
  if (!target) {
    return NextResponse.json({ error: "User not found" }, { status: 404 });
  }

  if (role === "INSTRUCTOR") {
    if (target.role !== "STUDENT") {
      return NextResponse.json(
        { error: "Instructors can only reset student passwords" },
        { status: 403 }
      );
    }
    try {
      await assertCanViewStudentStaff(session.user.id, role, target.id);
    } catch {
      return NextResponse.json(
        { error: "You do not have access to this student" },
        { status: 403 }
      );
    }
  }

  const passwordHash = await bcrypt.hash(password, 10);
  await prisma.user.update({
    where: { id: target.id },
    data: { passwordHash },
  });

  await logAudit(session.user.id, "staff_reset_password", target.id, {
    username: target.username,
    targetRole: target.role,
    byRole: role,
  });

  return NextResponse.json({
    ok: true,
    user: { id: target.id, name: target.name, username: target.username },
  });
}
