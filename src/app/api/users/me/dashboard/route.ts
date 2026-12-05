import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import {
  parseDashboardLayout,
  resolveLayout,
  type DashboardLayout,
} from "@/lib/dashboard/layout";
import type { DashboardSurface } from "@/lib/dashboard/registry";
import {
  getUserDashboardLayout,
  saveUserDashboardLayout,
} from "@/lib/user-prefs";

const SURFACES = new Set<DashboardSurface>([
  "instructor_class",
  "student_progress",
  "instructor_home",
  "student_home",
]);

function parseSurface(raw: string | null): DashboardSurface | null {
  if (!raw || !SURFACES.has(raw as DashboardSurface)) return null;
  return raw as DashboardSurface;
}

export async function GET(req: Request) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const surface = parseSurface(new URL(req.url).searchParams.get("surface"));
  if (!surface) {
    return NextResponse.json({ error: "Invalid surface" }, { status: 400 });
  }
  const layout = await getUserDashboardLayout(session.user.id, surface);
  return NextResponse.json({ surface, layout });
}

export async function PUT(req: Request) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  let body: { surface?: string; layout?: unknown };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }
  const surface = parseSurface(body.surface ?? null);
  if (!surface) {
    return NextResponse.json({ error: "Invalid surface" }, { status: 400 });
  }
  const parsed = parseDashboardLayout(body.layout);
  if (!parsed) {
    return NextResponse.json({ error: "Invalid layout" }, { status: 400 });
  }
  const layout: DashboardLayout = resolveLayout(surface, parsed);
  const saved = await saveUserDashboardLayout(
    session.user.id,
    surface,
    layout
  );
  return NextResponse.json({ surface, layout: saved });
}
