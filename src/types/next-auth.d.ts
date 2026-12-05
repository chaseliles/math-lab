import type { DefaultSession } from "next-auth";

declare module "next-auth" {
  interface Session {
    user: {
      id: string;
      username: string;
      role: "STUDENT" | "INSTRUCTOR" | "ADMIN";
      requirePasswordChange: boolean;
    } & DefaultSession["user"];
  }

  interface User {
    username?: string;
    role?: "STUDENT" | "INSTRUCTOR" | "ADMIN";
    requirePasswordChange?: boolean;
  }
}

declare module "next-auth/jwt" {
  interface JWT {
    id?: string;
    username?: string;
    role?: "STUDENT" | "INSTRUCTOR" | "ADMIN";
    requirePasswordChange?: boolean;
  }
}
