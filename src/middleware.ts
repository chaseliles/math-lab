import NextAuth from "next-auth";
import { authConfig } from "@/lib/auth.config";
import { NextResponse } from "next/server";

const { auth } = NextAuth(authConfig);

export default auth((req) => {
  const path = req.nextUrl.pathname;
  const role = req.auth?.user?.role;

  function go(pathname: string) {
    const url = req.nextUrl.clone();
    url.pathname = pathname;
    return NextResponse.redirect(url);
  }

  if (path.startsWith("/admin")) {
    if (!req.auth) {
      return go("/login");
    }
    if (role !== "ADMIN") {
      return go("/app");
    }
  }

  if (path.startsWith("/instructor")) {
    if (!req.auth) {
      return go("/login");
    }
    if (role !== "INSTRUCTOR" && role !== "ADMIN") {
      return go("/app");
    }
  }

  if (path.startsWith("/app") && !req.auth) {
    return go("/login");
  }

  return NextResponse.next();
});

export const config = {
  matcher: [
    "/app/:path*",
    "/instructor/:path*",
    "/admin/:path*",
  ],
};
