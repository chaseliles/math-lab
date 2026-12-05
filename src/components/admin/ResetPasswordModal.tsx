"use client";

import { useEffect, useId, useState } from "react";

type Target = {
  id: string;
  name: string;
  username: string;
};

/**
 * Small modal to set a new password for a user (admin or course instructor).
 */
export function ResetPasswordModal({
  target,
  onClose,
  onSuccess,
}: {
  target: Target | null;
  onClose: () => void;
  onSuccess?: (message: string) => void;
}) {
  const titleId = useId();
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!target) return;
    setPassword("");
    setConfirm("");
    setError(null);
    setBusy(false);
  }, [target]);

  useEffect(() => {
    if (!target) return;
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") onClose();
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [target, onClose]);

  if (!target) return null;

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!target) return;
    const user = target;
    setError(null);
    if (password.length < 6) {
      setError("Password must be at least 6 characters.");
      return;
    }
    if (password !== confirm) {
      setError("Passwords do not match.");
      return;
    }
    setBusy(true);
    try {
      const res = await fetch("/api/staff/reset-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ userId: user.id, password }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data.error || "Could not reset password.");
        setBusy(false);
        return;
      }
      onSuccess?.(
        `Password updated for ${user.name}. Share it securely with them.`
      );
      onClose();
    } catch {
      setError("Network error — try again.");
      setBusy(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-[70] flex items-end justify-center bg-black/45 p-4 sm:items-center ml-backdrop-in"
      onClick={(e) => {
        if (e.target === e.currentTarget && !busy) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        className="studio-well w-full max-w-md ml-modal-in"
      >
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 id={titleId} className="text-lg font-bold text-slate-900">
              Reset Password
            </h2>
            <p className="mt-1 text-sm text-slate-600">
              Set a temporary password for{" "}
              <strong className="text-slate-900">{target.name}</strong>
              <span className="block text-xs font-normal text-slate-500">
                {target.username}
              </span>
            </p>
          </div>
          <button
            type="button"
            disabled={busy}
            className="rounded-lg px-2 py-1 text-[var(--lab-faint,#9a9ba3)] hover:bg-white/10 hover:text-white"
            onClick={onClose}
            aria-label="Close"
          >
            ✕
          </button>
        </div>

        <form onSubmit={submit} className="mt-4 space-y-3">
          <label className="block text-xs font-semibold uppercase tracking-wide text-slate-500">
            New password
            <input
              type="password"
              autoFocus
              autoComplete="new-password"
              minLength={6}
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="mt-1 w-full rounded-lg border border-white/10 bg-[#07070a] px-3 py-2.5 text-sm font-normal text-[var(--lab-ink,#f3f5fb)] outline-none focus:border-white/30"
              placeholder="At least 6 characters"
            />
          </label>
          <label className="block text-xs font-semibold uppercase tracking-wide text-slate-500">
            Confirm password
            <input
              type="password"
              autoComplete="new-password"
              minLength={6}
              required
              value={confirm}
              onChange={(e) => setConfirm(e.target.value)}
              className="mt-1 w-full rounded-lg border border-white/10 bg-[#07070a] px-3 py-2.5 text-sm font-normal text-[var(--lab-ink,#f3f5fb)] outline-none focus:border-white/30"
              placeholder="Type it again"
            />
          </label>

          {error ? (
            <p className="rounded-lg border border-rose-300/25 bg-rose-400/10 px-3 py-2 text-sm text-rose-100">
              {error}
            </p>
          ) : null}

          <p className="text-[11px] leading-relaxed text-slate-500">
            They sign in with this password next time. Tell them privately —
            this tool does not send it anywhere.
          </p>

          <div className="flex flex-wrap justify-end gap-2 pt-1">
            <button
              type="button"
              disabled={busy}
              onClick={onClose}
              className="lab-pill lab-pill-ghost"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={busy}
              className="lab-pill lab-pill-solid disabled:opacity-60"
            >
              {busy ? "Saving…" : "Set Password"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
