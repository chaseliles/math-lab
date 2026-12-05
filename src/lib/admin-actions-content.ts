"use server";

import { revalidatePath } from "next/cache";
import { requireAdmin } from "@/lib/session";
import { prisma } from "@/lib/db";
import { logAudit } from "@/lib/usage";

export async function archiveProblem(formData: FormData) {
  const user = await requireAdmin();
  const id = String(formData.get("id") || "");
  await prisma.problemBankItem.update({
    where: { id },
    data: { status: "ARCHIVED" },
  });
  await logAudit(user.id, "archive_problem", id);
  revalidatePath("/admin/content");
}
