"use server";

import { redirect } from "next/navigation";
import { signOut } from "@/lib/auth";

/**
 * Clear the session, then redirect with Next.js (relative path).
 * Avoids Auth.js building an absolute redirect from AUTH_URL, which
 * breaks when the app is reached via localhost, 127.0.0.1, or a LAN IP.
 */
export async function signOutAction() {
  await signOut({ redirect: false });
  redirect("/login");
}
