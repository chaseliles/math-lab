import { auth } from "@/lib/auth";
import { redirect } from "next/navigation";
import type { Role } from "@prisma/client";
import { canAccessAdmin, canAccessInstructor } from "@/lib/rbac";

/** Users with this many logins or fewer see new-user onboarding (demo tour). */
export const NEW_USER_LOGIN_MAX = 3;

export async function requireUser() {
  const session = await auth();
  if (!session?.user?.id) redirect("/login");
  return session.user as {
    id: string;
    name?: string | null;
    username?: string | null;
    role: Role;
  };
}

/** True when the user has logged in ≤ NEW_USER_LOGIN_MAX times. */
export async function isNewUser(userId: string): Promise<boolean> {
  const { prisma } = await import("@/lib/db");
  const row = await prisma.user.findUnique({
    where: { id: userId },
    select: { loginCount: true },
  });
  return (row?.loginCount ?? 0) <= NEW_USER_LOGIN_MAX;
}

export async function requireInstructor() {
  const user = await requireUser();
  if (!canAccessInstructor(user.role)) redirect("/app");
  return user;
}

export async function requireAdmin() {
  const user = await requireUser();
  if (!canAccessAdmin(user.role)) redirect("/app");
  return user;
}
