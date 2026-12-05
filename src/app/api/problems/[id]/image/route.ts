import { NextResponse } from "next/server";
import fs from "fs";
import path from "path";
import { randomBytes } from "crypto";
import { requireInstructor } from "@/lib/session";
import { assertCanManageProblem } from "@/lib/course-bank";
import { safeImageExt } from "@/lib/image-ext";
import { prisma } from "@/lib/db";

export async function POST(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const user = await requireInstructor();
  const { id } = await params;
  await assertCanManageProblem(user, id);

  const form = await req.formData();
  const file = form.get("file");
  if (!(file instanceof File) || file.size <= 0) {
    return NextResponse.json({ error: "Choose an image." }, { status: 400 });
  }

  const ext = safeImageExt(file.name);
  if (!ext) {
    return NextResponse.json(
      { error: "Use a PNG, JPG, GIF, or WebP image." },
      { status: 400 }
    );
  }
  const name = `${Date.now()}-${randomBytes(3).toString("hex")}${ext}`;
  // Store in private uploads directory (not public)
  const dir = path.join(process.cwd(), "uploads", "problems", id);
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(path.join(dir, name), Buffer.from(await file.arrayBuffer()));
  // Return path that will be served through the authenticated API route
  const url = `/api/secure-image?path=problems/${id}/${name}`;

  const row = await prisma.problemBankItem.findUnique({
    where: { id },
    select: { imageRelsJson: true },
  });
  const existing = (() => {
    try {
      const parsed = JSON.parse(row?.imageRelsJson || "[]");
      return Array.isArray(parsed) ? parsed.filter((x) => typeof x === "string") : [];
    } catch {
      return [] as string[];
    }
  })();
  if (!existing.includes(url)) existing.push(url);
  await prisma.problemBankItem.update({
    where: { id },
    data: { imageRelsJson: JSON.stringify(existing) },
  });

  return NextResponse.json({ url });
}
