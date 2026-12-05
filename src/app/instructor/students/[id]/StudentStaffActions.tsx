"use client";

import { useState } from "react";
import { Card } from "@/components/ui/Card";
import { ResetPasswordModal } from "@/components/admin/ResetPasswordModal";
import { issueResetLink } from "@/lib/account-actions";

/** Coach tools on a student profile (password reset, etc.). */
export function StudentStaffActions({
  student,
}: {
  student: { id: string; name: string; username: string };
}) {
  const [open, setOpen] = useState(false);
  const [flash, setFlash] = useState<string | null>(null);

  return (
    <>
      <Card className="border-white/10 bg-white/[0.04]">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-bold text-[color:var(--lab-ink)]">Account tools</h2>
            <p className="mt-0.5 text-sm text-[color:var(--lab-dim)]">
              Reset a temporary password if this student cannot sign in. Only
              coaches on their course can do this.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setOpen(true)}
            className="lab-pill lab-pill-solid"
          >
            Reset Password
          </button>
          <button
            type="button"
            onClick={async () => {
              const res = await issueResetLink(student.id);
              if (res.error || !res.token) {
                setFlash(res.error || "Could not make a link");
                return;
              }
              const url = `${window.location.origin}/reset-password?token=${res.token}`;
              try {
                await navigator.clipboard.writeText(url);
                setFlash("Reset link copied. Give it to the student.");
              } catch {
                setFlash(url);
              }
            }}
            className="lab-pill lab-pill-ghost"
          >
            Copy reset link
          </button>
          </div>
        </div>
        {flash ? (
          <p className="mt-3 rounded-lg border border-emerald-400/30 bg-emerald-500/10 px-3 py-2 text-sm text-[#6ee7b7]">
            {flash}
          </p>
        ) : null}
      </Card>

      <ResetPasswordModal
        target={open ? student : null}
        onClose={() => setOpen(false)}
        onSuccess={(msg) => {
          setFlash(msg);
          window.setTimeout(() => setFlash(null), 6000);
        }}
      />
    </>
  );
}
