import type { Role } from "@prisma/client";

export type AppRole = Role;

export function isStaff(role: Role | string | undefined | null) {
  return role === "INSTRUCTOR" || role === "ADMIN";
}

export function isAdmin(role: Role | string | undefined | null) {
  return role === "ADMIN";
}

export function canAccessInstructor(role: Role | string | undefined | null) {
  return isStaff(role);
}

export function canAccessAdmin(role: Role | string | undefined | null) {
  return isAdmin(role);
}

export function roleHome(role: Role | string | undefined | null) {
  if (role === "ADMIN") return "/admin";
  if (role === "INSTRUCTOR") return "/instructor";
  return "/app";
}
