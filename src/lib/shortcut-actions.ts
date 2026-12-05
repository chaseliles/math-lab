"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/db";
import { requireInstructor, requireUser } from "@/lib/session";

export async function rateShortcut(
  shortcutId: string,
  stars: number
): Promise<{ ok: true; stars: number } | { ok: false; error: string }> {
  const user = await requireUser();
  const s = Math.round(Number(stars));
  if (!Number.isFinite(s) || s < 1 || s > 5) {
    return { ok: false, error: "Stars must be between 1 and 5." };
  }
  if (!shortcutId) {
    return { ok: false, error: "Missing shortcut." };
  }

  const exists = await prisma.shortcut.findFirst({
    where: { id: shortcutId, published: true, pendingReview: false },
    select: { id: true },
  });
  if (!exists) {
    return { ok: false, error: "Shortcut not found." };
  }

  await prisma.shortcutRating.upsert({
    where: {
      shortcutId_userId: { shortcutId, userId: user.id },
    },
    create: { shortcutId, userId: user.id, stars: s },
    update: { stars: s },
  });

  revalidatePath("/app/library");
  return { ok: true, stars: s };
}

export async function approveShortcut(shortcutId: string) {
  await requireInstructor();
  if (!shortcutId) return { ok: false as const, error: "Missing id" };
  await prisma.shortcut.update({
    where: { id: shortcutId },
    data: { published: true, pendingReview: false },
  });
  revalidatePath("/app/library");
  revalidatePath("/instructor/approvals");
  revalidatePath("/instructor/content");
  revalidatePath("/instructor");
  return { ok: true as const };
}

/** Form action wrappers for instructor review UI */
export async function approveShortcutForm(formData: FormData) {
  const id = String(formData.get("id") || "");
  await approveShortcut(id);
}

export async function rejectShortcut(shortcutId: string) {
  await requireInstructor();
  if (!shortcutId) return { ok: false as const, error: "Missing id" };
  await prisma.shortcut.delete({ where: { id: shortcutId } });
  revalidatePath("/app/library");
  revalidatePath("/instructor/approvals");
  revalidatePath("/instructor/content");
  revalidatePath("/instructor");
  return { ok: true as const };
}

export async function rejectShortcutForm(formData: FormData) {
  const id = String(formData.get("id") || "");
  await rejectShortcut(id);
}

export async function updatePendingShortcut(formData: FormData) {
  await requireInstructor();
  const id = String(formData.get("id") || "");
  const title = String(formData.get("title") || "").trim();
  const bodyMd = String(formData.get("bodyMd") || "").trim();
  const topic = String(formData.get("topic") || "").trim();
  if (!id || !title || !bodyMd) return;
  await prisma.shortcut.update({
    where: { id },
    data: { title, bodyMd, topic },
  });
  revalidatePath("/instructor/approvals");
  revalidatePath("/instructor/content");
  revalidatePath("/app/library");
}
