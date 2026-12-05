import { prisma } from "@/lib/db";
import { AdminUsersClient } from "./AdminUsersClient";

export default async function AdminUsersPage() {
  const users = await prisma.user.findMany({
    orderBy: { createdAt: "desc" },
    select: {
      id: true,
      username: true,
      name: true,
      role: true,
      active: true,
      xp: true,
      loginCount: true,
      createdAt: true,
      _count: {
        select: {
          enrollments: true,
          coursesOwned: true,
          courseStaff: true,
        },
      },
    },
  });

  const rows = users.map((u) => ({
    id: u.id,
    username: u.username,
    name: u.name,
    role: u.role,
    active: u.active,
    xp: u.xp,
    loginCount: u.loginCount,
    createdAt: u.createdAt.toISOString(),
    courseCount:
      u._count.enrollments + u._count.coursesOwned + u._count.courseStaff,
  }));

  return <AdminUsersClient initialUsers={rows} />;
}
