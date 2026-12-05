import {
  APP_CHANGE_SUMMARY,
  APP_VERSION_DATE,
  appVersionDisplay,
  appVersionFooterLine,
} from "@/lib/version";

/**
 * Site-wide version strip at the bottom of every page.
 * Pre-1.0 by design — bump `src/lib/version.ts` when shipping changes.
 */
export function SiteFooter() {
  return (
    <footer className="site-footer border-t border-slate-200/80 bg-slate-50/90 text-slate-500">
      <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-x-4 gap-y-1 px-3 py-2.5 text-[11px] leading-snug sm:px-4">
        <p className="min-w-0 font-medium text-slate-600">
          {appVersionFooterLine()}
          <span className="mx-1.5 text-slate-300" aria-hidden>
            ·
          </span>
          <span className="font-normal text-slate-400">{APP_VERSION_DATE}</span>
        </p>
        <p
          className="max-w-xl truncate text-slate-400"
          title={APP_CHANGE_SUMMARY}
        >
          <span className="font-semibold text-slate-500">
            {appVersionDisplay()}
          </span>
          <span className="mx-1">—</span>
          {APP_CHANGE_SUMMARY}
        </p>
      </div>
    </footer>
  );
}
