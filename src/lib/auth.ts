import NextAuth from "next-auth";
import Credentials from "next-auth/providers/credentials";
import bcrypt from "bcryptjs";
import { prisma } from "@/lib/db";
import { authConfig } from "@/lib/auth.config";
import { logUsage } from "@/lib/usage";
import { normalizeUsername } from "@/lib/username";

export const { handlers, auth, signIn, signOut } = NextAuth({
  ...authConfig,
  providers: [
    Credentials({
      name: "credentials",
      credentials: {
        username: { label: "Username", type: "text" },
        password: { label: "Password", type: "password" },
      },
      async authorize(credentials) {
        const username = normalizeUsername(String(credentials?.username || ""));
        const password = String(credentials?.password || "");
        if (!username || !password) return null;

        const user = await prisma.user.findUnique({ where: { username } });
        if (!user || !user.active) return null;

        // Check if account is locked out
        if (user.lockedOutUntil && user.lockedOutUntil > new Date()) {
          return null;
        }

        const ok = await bcrypt.compare(password, user.passwordHash);
        if (!ok) {
          // Track failed login attempts
          const now = new Date();
          const lastFailedAt = user.lastFailedLoginAt;
          const timeSinceLastFailed = lastFailedAt 
            ? now.getTime() - lastFailedAt.getTime() 
            : Infinity;
          
          // Reset counter if last failure was more than 15 minutes ago
          const resetWindow = 15 * 60 * 1000; // 15 minutes
          const failedAttempts = timeSinceLastFailed > resetWindow 
            ? 1 
            : user.failedLoginAttempts + 1;
          
          // Lock out after 5 failed attempts for 15 minutes
          const maxAttempts = 5;
          const lockoutDuration = 15 * 60 * 1000; // 15 minutes
          const lockedOutUntil = failedAttempts >= maxAttempts
            ? new Date(now.getTime() + lockoutDuration)
            : null;
          
          await prisma.user.update({
            where: { id: user.id },
            data: {
              failedLoginAttempts: failedAttempts,
              lastFailedLoginAt: now,
              lockedOutUntil,
            },
          });
          return null;
        }

        // Clear failed attempts on successful login
        await prisma.user.update({
          where: { id: user.id },
          data: { 
            loginCount: { increment: 1 },
            failedLoginAttempts: 0,
            lastFailedLoginAt: null,
            lockedOutUntil: null,
          },
        });
        await logUsage(user.id, "login", { username: user.username });

        return {
          id: user.id,
          name: user.name,
          username: user.username,
          role: user.role,
          requirePasswordChange: user.requirePasswordChange,
        };
      },
    }),
  ],
  session: { strategy: "jwt" },
  callbacks: {
    ...authConfig.callbacks,
    async jwt({ token, user }) {
      if (user) {
        token.id = user.id;
        token.role = (user as { role?: string }).role || "STUDENT";
        token.username = (user as { username?: string }).username;
        token.requirePasswordChange = (user as { requirePasswordChange?: boolean }).requirePasswordChange || false;
      }
      return token;
    },
    async session({ session, token }) {
      if (session.user) {
        session.user.id = String(token.id ?? token.sub ?? "");
        session.user.role =
          (token.role as "STUDENT" | "INSTRUCTOR" | "ADMIN") || "STUDENT";
        session.user.username = String(token.username || "");
        session.user.requirePasswordChange = Boolean(token.requirePasswordChange);
      }
      return session;
    },
  },
});
