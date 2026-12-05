"use client";

import Link from "next/link";
import { signIn } from "next-auth/react";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { AuthChrome, AuthField } from "@/components/layout/AuthChrome";

export default function LoginPage() {
  const router = useRouter();
  const showDemo =
    process.env.NEXT_PUBLIC_SHOW_DEMO_LOGIN === "true" ||
    process.env.NEXT_PUBLIC_SHOW_DEMO_LOGIN === "1";
  const [username, setUsername] = useState(showDemo ? "student" : "");
  const [password, setPassword] = useState(showDemo ? "mathlab123" : "");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);
    const res = await signIn("credentials", {
      username,
      password,
      redirect: false,
    });
    setLoading(false);
    if (res?.error) {
      setError("Invalid username or password");
      return;
    }
    try {
      const s = await fetch("/api/auth/session").then((r) => r.json());
      const requirePasswordChange = s?.user?.requirePasswordChange;
      const role = s?.user?.role;
      
      // Redirect to password change if required
      if (requirePasswordChange) {
        router.push("/change-password");
        return;
      }
      
      if (role === "ADMIN") router.push("/admin");
      else if (role === "INSTRUCTOR") router.push("/instructor");
      else router.push("/app");
    } catch {
      router.push("/app");
    }
    router.refresh();
  }

  return (
    <AuthChrome
      title="Log"
      accent="in"
      subtitle="Students, coaches, and admins — your dashboard follows your role."
      footer={
        <>
          Need an account? Ask your coach or admin to add you to the roster.
        </>
      }
    >
      <form onSubmit={onSubmit} className="space-y-4">
        <AuthField
          label="Username"
          value={username}
          onChange={setUsername}
          autoComplete="username"
          required
        />
        <AuthField
          label="Password"
          type="password"
          value={password}
          onChange={setPassword}
          autoComplete="current-password"
          required
        />
        {error && (
          <p className="rounded-lg bg-rose-500/15 px-3 py-2 text-sm text-rose-200">
            {error}
          </p>
        )}
        <button
          type="submit"
          disabled={loading}
          className="auth-submit"
        >
          {loading ? "Signing in…" : "Sign in"}
        </button>
      </form>
      <p className="mt-3 text-center text-sm">
        <Link href="/forgot-password" className="text-[#c8c9ce] hover:text-white">
          Forgot password?
        </Link>
      </p>
      {showDemo ? (
      <p className="mt-4 text-center text-xs text-[#9a9ba3]">
        Demo: student / instructor / admin · password{" "}
        <code className="text-[#f3f5fb]">mathlab123</code>
      </p>
      ) : null}
    </AuthChrome>
  );
}
