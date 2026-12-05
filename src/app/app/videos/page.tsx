import { redirect } from "next/navigation";

/** Legacy route — unified under /app/library */
export default function VideosRedirectPage() {
  redirect("/app/library?kind=video");
}
