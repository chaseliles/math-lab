"use client";

import { HeroActionButton } from "@/components/ui/PageHero";

export function ApproveAllButton({
  count,
  label = "Approve all",
  confirmLabel,
  action,
  variant = "hero",
}: {
  count: number;
  label?: string;
  confirmLabel?: string;
  action: (formData?: FormData) => Promise<void>;
  variant?: "hero" | "section";
}) {
  if (!count) return null;

  return (
    <form
      action={action}
      onSubmit={(e) => {
        const msg =
          confirmLabel ||
          `Approve ${count} item${count === 1 ? "" : "s"} and publish them for students?`;
        if (!window.confirm(msg)) e.preventDefault();
      }}
      className={variant === "hero" ? "w-full" : ""}
    >
      {variant === "hero" ? (
        <HeroActionButton type="submit" icon="✓">
          {label}
        </HeroActionButton>
      ) : (
        <button
          type="submit"
          className="lab-pill lab-pill-solid"
        >
          {label}
        </button>
      )}
    </form>
  );
}
