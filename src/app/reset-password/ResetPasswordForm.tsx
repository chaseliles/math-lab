"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { AuthChrome, AuthField } from "@/components/layout/AuthChrome";
import { redeemResetToken } from "@/lib/account-actions";

export function ResetPasswordForm({ token }: { token: string }) {
  const router = useRouter();
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  return (
    <AuthChrome
      title="Choose"
      accent="password"
      subtitle="One-time link from your coach."
      footer={
        <Link href="/login" className="text-[#c8c9ce] hover:text-white">
          Sign in
        </Link>
      }
    >
      <form
        className="space-y-4"
        onSubmit={async (e) => {
          e.preventDefault();
          setLoading(true);
          const res = await redeemResetToken(token, password);
          setLoading(false);
          if (res.error) {
            setError(res.error);
            return;
          }
          router.push("/login");
        }}
      >
        <AuthField
          label="New password"
          type="password"
          value={password}
          onChange={setPassword}
          required
        />
        {error ? (
          <p className="rounded-lg bg-rose-500/15 px-3 py-2 text-sm text-rose-200">
            {error}
          </p>
        ) : null}
        <button
          disabled={loading || !token}
          className="auth-submit disabled:opacity-50"
        >
          {loading ? "Saving…" : "Set password"}
        </button>
      </form>
    </AuthChrome>
  );
}
