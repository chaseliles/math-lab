import { redirect } from "next/navigation";

/** Progress is the student home — keep URL for old bookmarks. */
export default function ProgressRedirectPage() {
  redirect("/app");
}
