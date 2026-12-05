"use client";

import { useState } from "react";
import { ResetPasswordModal } from "./ResetPasswordModal";
import { cn } from "@/lib/utils";

type Target = {
  id: string;
  name: string;
  username: string;
};

/** Opens the shared reset-password modal for a user. */
export function ResetPasswordButton({
  user,
  className,
  label = "Reset password",
  onSuccess,
}: {
  user: Target;
  className?: string;
  label?: string;
  onSuccess?: (message: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const [flash, setFlash] = useState<string | null>(null);

  return (
    <>
      <button
        type="button"
        className={cn(
          "btn-live text-sm font-semibold text-indigo-600 hover:underline",
          className
        )}
        onClick={() => {
          setFlash(null);
          setOpen(true);
        }}
      >
        {label}
      </button>
      {flash ? (
        <span className="ml-2 text-xs font-medium text-emerald-700">{flash}</span>
      ) : null}
      {open ? (
        <ResetPasswordModal
          target={user}
          onClose={() => setOpen(false)}
          onSuccess={(msg) => {
            setFlash(msg);
            onSuccess?.(msg);
            window.setTimeout(() => setFlash(null), 5000);
          }}
        />
      ) : null}
    </>
  );
}
