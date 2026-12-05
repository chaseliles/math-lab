import type { NextAuthConfig } from "next-auth";

export const authConfig = {
  trustHost: true,
  secret: process.env.AUTH_SECRET,
  pages: {
    signIn: "/login",
  },
  providers: [],
  callbacks: {
    authorized({ auth, request }) {
      const path = request.nextUrl.pathname;
      const isProtected =
        path.startsWith("/app") ||
        path.startsWith("/instructor") ||
        path.startsWith("/admin");
      if (isProtected) return !!auth?.user;
      return true;
    },
    async jwt({ token, user }) {
      if (user) {
        token.id = user.id;
        if ("role" in user) token.role = (user as { role: string }).role;
      }
      return token;
    },
    async session({ session, token }) {
      if (session.user) {
        session.user.id = String(token.id ?? token.sub ?? "");
        session.user.role =
          (token.role as "STUDENT" | "INSTRUCTOR" | "ADMIN") || "STUDENT";
      }
      return session;
    },
  },
} satisfies NextAuthConfig;
