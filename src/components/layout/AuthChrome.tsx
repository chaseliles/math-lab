import Link from "next/link";
import type { ReactNode } from "react";
import { Outfit } from "next/font/google";
import "./auth.css";

const outfit = Outfit({
  subsets: ["latin"],
  weight: ["300", "400", "500", "600", "700"],
});

const HIGHLIGHTS = [
  {
    t: "One join code",
    d: "Students enter the class. You pick the events you host.",
  },
  {
    t: "Train & mock",
    d: "Topic drills, speed sets, and full timed exams",
  },
  {
    t: "Class board",
    d: "Where the class stands — mastery, ranking, weak topics",
  },
] as const;

/** Login / register chrome — same void, Outfit, and white pills as the dashboard. */
export function AuthChrome({
  title,
  accent,
  subtitle,
  children,
  footer,
}: {
  title: string;
  accent: string;
  subtitle: string;
  children: ReactNode;
  footer: ReactNode;
}) {
  return (
    <div className={`auth-void ${outfit.className}`}>
      <div className="auth-void-inner">
        <div className="auth-brand">
          <Link href="/" className="auth-mark">
            <span className="auth-sigma">Σ</span>
            Math Lab
          </Link>
          <h2>
            Contest practice
            <br />
            for the room.
          </h2>
          <p>
            Topic work, timed mocks, and a class board. Coaches import their
            own packets.
          </p>
          <ul>
            {HIGHLIGHTS.map((h, i) => (
              <li key={h.t} style={{ ["--i" as string]: i }}>
                <b>{h.t}</b>
                <span>{h.d}</span>
              </li>
            ))}
          </ul>
        </div>

        <div className="auth-card">
          <p className="auth-kicker">Account</p>
          <h1>
            {title} {accent}
          </h1>
          <p className="auth-sub">{subtitle}</p>
          {children}
          <div className="auth-foot">{footer}</div>
          <p className="auth-back">
            <Link href="/">Back to home</Link>
          </p>
        </div>
      </div>
    </div>
  );
}

export function AuthField({
  label,
  value,
  onChange,
  type = "text",
  required,
  autoComplete,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  type?: string;
  required?: boolean;
  autoComplete?: string;
}) {
  return (
    <div>
      <label className="mb-1 block text-[0.7rem] font-medium uppercase tracking-[0.12em] text-[#9a9ba3]">
        {label}
      </label>
      <input
        type={type}
        autoComplete={autoComplete}
        className="w-full border-0 border-b border-white/20 bg-transparent px-0 py-2 text-[#f3f5fb] outline-none transition focus:border-white"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        required={required}
      />
    </div>
  );
}
