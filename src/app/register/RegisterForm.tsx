"use client";

import { useState } from "react";
import { signIn } from "next-auth/react";
import { useRouter } from "next/navigation";
import { AuthField } from "@/components/layout/AuthChrome";

export function RegisterForm() {
  const router = useRouter();
  const [name, setName] = useState("");
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, username, password, role: "coach" }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Could not sign up");
      const login = await signIn("credentials", {
        username,
        password,
        redirect: false,
      });
      if (login?.error) {
        router.push("/login");
        return;
      }
      router.push("/instructor");
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not sign up");
      setLoading(false);
    }
  }

  return (
    <form onSubmit={onSubmit} className="space-y-4">
      <AuthField
        label="Name"
        value={name}
        onChange={setName}
        autoComplete="name"
        required
      />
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
        autoComplete="new-password"
        required
      />
      {error ? (
        <p className="rounded-lg bg-rose-500/15 px-3 py-2 text-sm text-rose-200">
          {error}
        </p>
      ) : null}
      <button
        type="submit"
        disabled={loading}
        className="auth-submit"
      >
        {loading ? "Creating account…" : "Sign up"}
      </button>
    </form>
  );
}
