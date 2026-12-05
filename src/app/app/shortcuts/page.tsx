import { redirect } from "next/navigation";

/** Legacy route — unified under /app/library */
export default function ShortcutsRedirectPage() {
  redirect("/app/library?kind=tip");
}
