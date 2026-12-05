"use server";

import { revalidatePath } from "next/cache";
import { requireAdmin } from "@/lib/session";
import { prisma } from "@/lib/db";
import { logAudit } from "@/lib/usage";

export async function updateSystemConfig(formData: FormData) {
  const user = await requireAdmin();
  const json = String(formData.get("json") || "{}");
  JSON.parse(json); // validate
  await prisma.systemConfig.upsert({
    where: { id: "default" },
    create: { id: "default", json },
    update: { json },
  });
  await logAudit(user.id, "update_system_config", "default");
  revalidatePath("/admin/system");
}

export async function updateScoringPack(formData: FormData) {
  const user = await requireAdmin();
  const id = String(formData.get("id") || "");
  const rulesJson = String(formData.get("rulesJson") || "{}");
  JSON.parse(rulesJson);
  await prisma.scoringPack.update({
    where: { id },
    data: { rulesJson },
  });
  await logAudit(user.id, "update_scoring_pack", id);
  revalidatePath("/admin/system");
}
