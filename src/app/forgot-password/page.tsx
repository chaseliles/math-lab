"use client";

import { useState } from "react";
import Link from "next/link";
import { AuthChrome, AuthField } from "@/components/layout/AuthChrome";
import { requestPasswordReset } from "@/lib/account-actions";

export default function ForgotPasswordPage() {
  const [username, setUsername] = useState("");
  const [msg, setMsg] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  return (
    <AuthChrome
      title="Reset"
      accent="password"
      subtitle="Your coach will see the request and can issue a one-time link."
      footer={
        <Link href="/login" className="text-[#c8c9ce] hover:text-white">
          Back to sign in
        </Link>
      }
    >
      <form
        className="space-y-4"
        onSubmit={async (e) => {
          e.preventDefault();
          setLoading(true);
          const res = await requestPasswordReset(username);
          setMsg(res.message || res.error || "Done");
          setLoading(false);
        }}
      >
        <AuthField
          label="Username"
          value={username}
          onChange={setUsername}
          autoComplete="username"
          required
        />
        <button
          disabled={loading}
          className="auth-submit"
        >
          {loading ? "Sending…" : "Ask coach for a reset"}
        </button>
        {msg ? <p className="text-sm text-[#c8c9ce]">{msg}</p> : null}
      </form>
    </AuthChrome>
  );
}
