import { redirect } from "next/navigation";

/** Legacy path — content approvals is the unified queue. */
export default function InstructorShortcutsRedirectPage() {
  redirect("/instructor/approvals");
}
