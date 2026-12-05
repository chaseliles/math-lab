import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/db";
import bcrypt from "bcryptjs";
import { logAudit } from "@/lib/usage";
import type { Role } from "@prisma/client";
import { isValidUsername, normalizeUsername } from "@/lib/username";

export async function GET() {
  const session = await auth();
  if (!session?.user || session.user.role !== "ADMIN") {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }
  const users = await prisma.user.findMany({
    orderBy: { createdAt: "desc" },
    select: {
      id: true,
      username: true,
      name: true,
      role: true,
      active: true,
      createdAt: true,
      xp: true,
      loginCount: true,
      _count: {
        select: {
          enrollments: true,
          coursesOwned: true,
          courseStaff: true,
        },
      },
    },
  });
  return NextResponse.json({
    users: users.map((u) => ({
      id: u.id,
      username: u.username,
      name: u.name,
      role: u.role,
      active: u.active,
      createdAt: u.createdAt.toISOString(),
      xp: u.xp,
      loginCount: u.loginCount,
      courseCount:
        u._count.enrollments + u._count.coursesOwned + u._count.courseStaff,
    })),
  });
}

export async function POST(req: Request) {
  const session = await auth();
  if (!session?.user || session.user.role !== "ADMIN") {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }
  const body = await req.json();
  const username = normalizeUsername(String(body.username || body.email || ""));
  const name = String(body.name || "").trim();
  const role = String(body.role || "STUDENT") as Role;
  const password = String(body.password || "mathlab123");

  if (!isValidUsername(username) || !name) {
    return NextResponse.json(
      { error: "Name and username required" },
      { status: 400 }
    );
  }

  const passwordHash = await bcrypt.hash(password, 10);
  // New accounts with default password require a password change
  const isDefaultPassword = password === "mathlab123";
  const user = await prisma.user.create({
    data: { 
      username, 
      name, 
      role, 
      passwordHash,
      requirePasswordChange: isDefaultPassword,
    },
  });
  await logAudit(session.user.id, "admin_create_user", user.id, {
    username,
    role,
  });
  return NextResponse.json({ user });
}

export async function PATCH(req: Request) {
  const session = await auth();
  if (!session?.user || session.user.role !== "ADMIN") {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }
  const body = await req.json();
  const id = String(body.id || "");
  if (!id) return NextResponse.json({ error: "id required" }, { status: 400 });

  const data: {
    role?: Role;
    active?: boolean;
    passwordHash?: string;
    name?: string;
  } = {};
  if (body.role) data.role = body.role as Role;
  if (typeof body.active === "boolean") data.active = body.active;
  if (body.name) data.name = String(body.name);
  if (body.password) {
    data.passwordHash = await bcrypt.hash(String(body.password), 10);
  }

  const user = await prisma.user.update({ where: { id }, data });
  await logAudit(session.user.id, "admin_update_user", id, body);
  return NextResponse.json({ user });
}
