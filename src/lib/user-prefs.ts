import { prisma } from "@/lib/db";
import {
  resolveLayout,
  type DashboardLayout,
} from "@/lib/dashboard/layout";
import type { DashboardSurface } from "@/lib/dashboard/registry";

export type UserPrefs = {
  dashboards?: Partial<Record<DashboardSurface, DashboardLayout>>;
};

export function parseUserPrefs(raw: string | null | undefined): UserPrefs {
  if (!raw || raw === "{}") return {};
  try {
    const o = JSON.parse(raw) as UserPrefs;
    if (!o || typeof o !== "object") return {};
    return o;
  } catch {
    return {};
  }
}

export function serializeUserPrefs(prefs: UserPrefs): string {
  return JSON.stringify(prefs);
}

export async function getUserDashboardLayout(
  userId: string,
  surface: DashboardSurface
): Promise<DashboardLayout> {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { prefsJson: true },
  });
  const prefs = parseUserPrefs(user?.prefsJson);
  return resolveLayout(surface, prefs.dashboards?.[surface] ?? null);
}

export async function saveUserDashboardLayout(
  userId: string,
  surface: DashboardSurface,
  layout: DashboardLayout
): Promise<DashboardLayout> {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { prefsJson: true },
  });
  const prefs = parseUserPrefs(user?.prefsJson);
  const resolved = resolveLayout(surface, layout);
  prefs.dashboards = {
    ...(prefs.dashboards || {}),
    [surface]: resolved,
  };
  await prisma.user.update({
    where: { id: userId },
    data: { prefsJson: serializeUserPrefs(prefs) },
  });
  return resolved;
}
