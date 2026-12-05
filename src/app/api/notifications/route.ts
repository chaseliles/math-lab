import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { isStaff } from "@/lib/rbac";
import {
  EMPTY_NOTIFICATIONS,
  getStaffNotifications,
} from "@/lib/notifications";

export async function GET() {
  const session = await auth();
  if (!session?.user?.id || !isStaff(session.user.role)) {
    return NextResponse.json(EMPTY_NOTIFICATIONS, { status: 401 });
  }
  const data = await getStaffNotifications({
    id: session.user.id,
    role: session.user.role,
  });
  return NextResponse.json(data, {
    headers: { "Cache-Control": "no-store" },
  });
}
