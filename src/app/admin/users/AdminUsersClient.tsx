"use client";

import { useMemo, useState } from "react";
import { ContentWell, PageHero, PageShell } from "@/components/ui/PageHero";
import { Card } from "@/components/ui/Card";
import { ResetPasswordModal } from "@/components/admin/ResetPasswordModal";

export type AdminUserRow = {
  id: string;
  username: string;
  name: string;
  role: string;
  active: boolean;
  xp: number;
  loginCount: number;
  createdAt: string;
  courseCount: number;
};

export function AdminUsersClient({
  initialUsers,
}: {
  initialUsers: AdminUserRow[];
}) {
  const [users, setUsers] = useState(initialUsers);
  const [error, setError] = useState<string | null>(null);
  const [ok, setOk] = useState<string | null>(null);
  const [q, setQ] = useState("");
  const [roleFilter, setRoleFilter] = useState("ALL");
  const [activeFilter, setActiveFilter] = useState("ALL");
  const [name, setName] = useState("");
  const [username, setUsername] = useState("");
  const [role, setRole] = useState("STUDENT");
  const [password, setPassword] = useState("mathlab123");
  const [creating, setCreating] = useState(false);
  const [resetTarget, setResetTarget] = useState<AdminUserRow | null>(null);

  const filtered = useMemo(() => {
    const needle = q.trim().toLowerCase();
    return users.filter((u) => {
      if (roleFilter !== "ALL" && u.role !== roleFilter) return false;
      if (activeFilter === "ACTIVE" && !u.active) return false;
      if (activeFilter === "INACTIVE" && u.active) return false;
      if (!needle) return true;
      return (
        u.name.toLowerCase().includes(needle) ||
        u.username.toLowerCase().includes(needle)
      );
    });
  }, [users, q, roleFilter, activeFilter]);

  const counts = useMemo(() => {
    const byRole = { STUDENT: 0, INSTRUCTOR: 0, ADMIN: 0 };
    let inactive = 0;
    for (const u of users) {
      if (u.role in byRole) byRole[u.role as keyof typeof byRole]++;
      if (!u.active) inactive++;
    }
    return { ...byRole, inactive, total: users.length };
  }, [users]);

  async function reload() {
    const res = await fetch("/api/admin/users");
    const data = await res.json();
    if (!res.ok) {
      setError(data.error || "Failed to reload users");
      return;
    }
    setUsers(
      (data.users as AdminUserRow[]).map((u) => ({
        ...u,
        createdAt:
          typeof u.createdAt === "string"
            ? u.createdAt
            : new Date(u.createdAt).toISOString(),
        courseCount: u.courseCount ?? 0,
      }))
    );
  }

  async function createUser(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setOk(null);
    setCreating(true);
    try {
      const res = await fetch("/api/admin/users", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, username, role, password }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Create failed");
        return;
      }
      setName("");
      setUsername("");
      setPassword("mathlab123");
      setOk(`Created ${data.user?.name || username}`);
      await reload();
    } finally {
      setCreating(false);
    }
  }

  async function patch(id: string, body: Record<string, unknown>) {
    setError(null);
    setOk(null);
    const res = await fetch("/api/admin/users", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id, ...body }),
    });
    if (!res.ok) {
      const data = await res.json();
      setError(data.error || "Update failed");
      return;
    }
    await reload();
  }

  return (
    <PageShell>
      <PageHero
        accent="admin"
        badge="Admin · People"
        title="Users"
        titleAccent="& Roles"
        description="Create accounts, assign roles, disable access, and reset passwords. Coaches can also reset passwords for students in their own courses."
        stats={[
          { label: "accounts", value: counts.total, tone: "text-violet-300" },
          { label: "students", value: counts.STUDENT, tone: "text-indigo-300" },
          {
            label: "instructors",
            value: counts.INSTRUCTOR,
            tone: "text-sky-300",
          },
          { label: "admins", value: counts.ADMIN, tone: "text-fuchsia-300" },
        ]}
      />

      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_20rem]">
        <Card>
          <h2 className="font-bold text-slate-900">Create User</h2>
          <p className="mt-1 text-sm text-slate-600">
            New accounts get the temporary password you set below. Share it
            privately.
          </p>
          <form
            onSubmit={createUser}
            className="mt-3 grid gap-3 sm:grid-cols-2"
          >
            <input
              className="rounded-lg border border-white/10 bg-[#07070a] px-3 py-2 text-sm text-[var(--lab-ink,#f3f5fb)] outline-none focus:border-white/30"
              placeholder="Full name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              required
            />
            <input
              className="rounded-lg border border-white/10 bg-[#07070a] px-3 py-2 text-sm text-[var(--lab-ink,#f3f5fb)] outline-none focus:border-white/30"
              placeholder="Username"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              autoComplete="username"
              required
            />
            <select
              className="rounded-lg border border-white/10 bg-[#07070a] px-3 py-2 text-sm text-[var(--lab-ink,#f3f5fb)] outline-none focus:border-white/30"
              value={role}
              onChange={(e) => setRole(e.target.value)}
            >
              <option value="STUDENT">Student</option>
              <option value="INSTRUCTOR">Instructor</option>
              <option value="ADMIN">Admin</option>
            </select>
            <input
              className="rounded-lg border border-white/10 bg-[#07070a] px-3 py-2 text-sm text-[var(--lab-ink,#f3f5fb)] outline-none focus:border-white/30"
              placeholder="Temporary password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              minLength={6}
              required
            />
            <button
              type="submit"
              disabled={creating}
              className="lab-pill lab-pill-solid sm:col-span-2 sm:w-fit disabled:opacity-60"
            >
              {creating ? "Creating…" : "Create User"}
            </button>
          </form>
        </Card>

        <Card className="!border-white/10 !bg-white/[0.04] !shadow-none">
          <h2 className="font-bold text-slate-900">Quick Tips</h2>
          <ul className="mt-2 space-y-2 text-sm text-slate-700">
            <li>
              <strong>Reset password</strong> opens a small dialog — never
              silent-reset to a default.
            </li>
            <li>
              <strong>Disable</strong> blocks login without deleting history.
            </li>
            <li>
              Instructors reset student passwords from{" "}
              <strong>Students</strong> or a student profile.
            </li>
          </ul>
        </Card>
      </div>

      {(error || ok) && (
        <p
          className={
            error
              ? "rounded-xl border border-rose-300/25 bg-rose-400/10 px-4 py-2 text-sm text-rose-100"
              : "rounded-xl border border-emerald-300/25 bg-emerald-400/10 px-4 py-2 text-sm text-emerald-100"
          }
        >
          {error || ok}
        </p>
      )}

      <ContentWell className="space-y-3">
        <div className="flex flex-wrap items-end gap-2">
          <label className="relative min-w-[14rem] flex-1">
            <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400">
              ⌕
            </span>
            <input
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Search name or username…"
              className="w-full rounded-full border border-white/10 bg-[#07070a] py-2 pl-9 pr-3 text-sm text-[var(--lab-ink,#f3f5fb)] outline-none focus:border-white/30"
            />
          </label>
          <label className="text-xs font-medium text-slate-600">
            Role
            <select
              className="mt-0.5 block rounded-lg border border-white/10 bg-[#07070a] px-2 py-2 text-sm text-[var(--lab-ink,#f3f5fb)] outline-none"
              value={roleFilter}
              onChange={(e) => setRoleFilter(e.target.value)}
            >
              <option value="ALL">All</option>
              <option value="STUDENT">Student</option>
              <option value="INSTRUCTOR">Instructor</option>
              <option value="ADMIN">Admin</option>
            </select>
          </label>
          <label className="text-xs font-medium text-slate-600">
            Status
            <select
              className="mt-0.5 block rounded-lg border border-white/10 bg-[#07070a] px-2 py-2 text-sm text-[var(--lab-ink,#f3f5fb)] outline-none"
              value={activeFilter}
              onChange={(e) => setActiveFilter(e.target.value)}
            >
              <option value="ALL">All</option>
              <option value="ACTIVE">Active</option>
              <option value="INACTIVE">Disabled</option>
            </select>
          </label>
          <p className="ml-auto self-center text-xs tabular-nums text-slate-500">
            Showing <strong className="text-slate-800">{filtered.length}</strong>
            {counts.inactive ? (
              <span className="text-amber-700">
                {" "}
                · {counts.inactive} disabled
              </span>
            ) : null}
          </p>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-white/8 text-[11px] font-semibold uppercase tracking-wide text-[var(--lab-faint,#9a9ba3)]">
              <tr>
                <th className="px-3 py-2.5">Person</th>
                <th className="px-3 py-2.5">Role</th>
                <th className="px-3 py-2.5">Status</th>
                <th className="px-3 py-2.5">Activity</th>
                <th className="px-3 py-2.5 text-right">Actions</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((u) => (
                <tr
                  key={u.id}
                  className="border-t border-white/8 hover:bg-white/[0.04]"
                >
                  <td className="px-3 py-2.5">
                    <div className="font-medium text-slate-900">{u.name}</div>
                    <div className="text-[11px] text-slate-500">{u.username}</div>
                  </td>
                  <td className="px-3 py-2.5">
                    <select
                      className="rounded-lg border border-white/10 bg-[#07070a] px-2 py-1 text-xs font-semibold text-[var(--lab-ink,#f3f5fb)]"
                      value={u.role}
                      onChange={(e) =>
                        void patch(u.id, { role: e.target.value })
                      }
                    >
                      <option value="STUDENT">Student</option>
                      <option value="INSTRUCTOR">Instructor</option>
                      <option value="ADMIN">Admin</option>
                    </select>
                  </td>
                  <td className="px-3 py-2.5">
                    <span
                      className={
                        u.active
                          ? "rounded-full border border-emerald-300/30 bg-emerald-400/15 px-2 py-0.5 text-[11px] font-semibold text-emerald-100"
                          : "rounded-full border border-white/10 bg-white/[0.08] px-2 py-0.5 text-[11px] font-semibold text-[var(--lab-dim,#c8c9ce)]"
                      }
                    >
                      {u.active ? "Active" : "Disabled"}
                    </span>
                  </td>
                  <td className="px-3 py-2.5 text-xs text-slate-600">
                    <div>{u.xp} XP · {u.loginCount} logins</div>
                    <div className="text-[10px] text-slate-400">
                      {u.courseCount
                        ? `${u.courseCount} course link${u.courseCount === 1 ? "" : "s"}`
                        : "No courses"}{" "}
                      · joined {new Date(u.createdAt).toLocaleDateString()}
                    </div>
                  </td>
                  <td className="px-3 py-2.5 text-right">
                    <div className="flex flex-wrap justify-end gap-2">
                      <button
                        type="button"
                        className="lab-pill lab-pill-sm lab-pill-ghost"
                        onClick={() => void patch(u.id, { active: !u.active })}
                      >
                        {u.active ? "Disable" : "Enable"}
                      </button>
                      <button
                        type="button"
                        className="lab-pill lab-pill-sm lab-pill-solid"
                        onClick={() => setResetTarget(u)}
                      >
                        Reset Password
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
              {!filtered.length && (
                <tr>
                  <td
                    colSpan={5}
                    className="px-3 py-10 text-center text-sm text-slate-500"
                  >
                    No users match these filters.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </ContentWell>

      <ResetPasswordModal
        target={
          resetTarget
            ? {
                id: resetTarget.id,
                name: resetTarget.name,
                username: resetTarget.username,
              }
            : null
        }
        onClose={() => setResetTarget(null)}
        onSuccess={(msg) => setOk(msg)}
      />
    </PageShell>
  );
}
