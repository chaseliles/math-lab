import { prisma } from "@/lib/db";

export async function logUsage(
  userId: string | null | undefined,
  action: string,
  meta: Record<string, unknown> = {}
) {
  try {
    await prisma.usageEvent.create({
      data: {
        userId: userId || null,
        action,
        metaJson: JSON.stringify(meta),
      },
    });
  } catch {
    // non-fatal
  }
}

export async function logAudit(
  actorId: string | null | undefined,
  action: string,
  target = "",
  meta: Record<string, unknown> = {}
) {
  try {
    await prisma.auditLog.create({
      data: {
        actorId: actorId || null,
        action,
        target,
        metaJson: JSON.stringify(meta),
      },
    });
  } catch {
    // non-fatal
  }
}
