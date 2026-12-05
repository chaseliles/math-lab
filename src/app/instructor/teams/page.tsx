import { redirect } from "next/navigation";

export default async function TeamsRedirect({
  searchParams,
}: {
  searchParams?: Promise<{ courseId?: string; contest?: string }>;
}) {
  const sp = searchParams ? await searchParams : {};
  const q = new URLSearchParams();
  if (sp.courseId) q.set("courseId", sp.courseId);
  if (sp.contest) q.set("contest", sp.contest);
  const suffix = q.toString();
  redirect(`/instructor/season${suffix ? `?${suffix}` : ""}`);
}
