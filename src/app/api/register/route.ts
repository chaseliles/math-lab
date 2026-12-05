import { NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { prisma } from "@/lib/db";
import { logAudit } from "@/lib/usage";
import { isValidUsername, normalizeUsername } from "@/lib/username";

export async function POST(req: Request) {
  try {
    // Off by default: staff create accounts. Set ALLOW_PUBLIC_REGISTER=true to allow open sign-up
    // (note: open sign-up can create coach/instructor accounts).
    const allow = /^(1|true|yes|on)$/i.test(process.env.ALLOW_PUBLIC_REGISTER || "");
    if (!allow) {
      return NextResponse.json(
        {
          error:
            "Public registration is disabled. Ask your instructor or admin for an account.",
        },
        { status: 403 }
      );
    }

    const body = await req.json();
    const username = normalizeUsername(String(body.username || body.email || ""));
    const name = String(body.name || "").trim();
    const password = String(body.password || "");
    const joinCode = String(body.joinCode || "")
      .trim()
      .toUpperCase();

    if (!isValidUsername(username) || !name || password.length < 6) {
      return NextResponse.json(
        {
          error:
            "Name, username (letters, numbers, . _ -), and password (6+ chars) required",
        },
        { status: 400 }
      );
    }

    const existing = await prisma.user.findUnique({ where: { username } });
    if (existing) {
      return NextResponse.json({ error: "Username already taken" }, { status: 400 });
    }

    const asCoach = /^(coach|instructor)$/i.test(String(body.role || "coach"));
    const passwordHash = await bcrypt.hash(password, 10);
    const user = await prisma.user.create({
      data: {
        username,
        name,
        passwordHash,
        role: asCoach ? "INSTRUCTOR" : "STUDENT",
      },
    });

    if (joinCode) {
      const course = await prisma.course.findUnique({ where: { joinCode } });
      if (course) {
        await prisma.enrollment.create({
          data: { userId: user.id, courseId: course.id },
        });
      }
    }

    await logAudit(user.id, "user_register", user.id, { username });

    return NextResponse.json({ ok: true });
  } catch (e) {
    return NextResponse.json(
      { error: e instanceof Error ? e.message : "Register failed" },
      { status: 500 }
    );
  }
}
