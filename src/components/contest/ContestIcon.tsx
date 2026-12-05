export function ContestIcon({
  contest,
  className = "h-5 w-5",
}: {
  contest: string;
  className?: string;
}) {
  if (contest === "CALCULATOR") {
    return (
      <svg
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.8"
        className={className}
        aria-hidden
      >
        <rect x="5" y="2.5" width="14" height="19" rx="2.2" />
        <rect x="7.5" y="5" width="9" height="4" rx="0.8" fill="currentColor" stroke="none" />
        <circle cx="8.5" cy="12.2" r="0.9" fill="currentColor" stroke="none" />
        <circle cx="12" cy="12.2" r="0.9" fill="currentColor" stroke="none" />
        <circle cx="15.5" cy="12.2" r="0.9" fill="currentColor" stroke="none" />
        <circle cx="8.5" cy="15.4" r="0.9" fill="currentColor" stroke="none" />
        <circle cx="12" cy="15.4" r="0.9" fill="currentColor" stroke="none" />
        <circle cx="15.5" cy="15.4" r="0.9" fill="currentColor" stroke="none" />
        <circle cx="8.5" cy="18.6" r="0.9" fill="currentColor" stroke="none" />
        <rect x="11.1" y="17.7" width="5.3" height="1.8" rx="0.9" fill="currentColor" stroke="none" />
      </svg>
    );
  }
  if (contest === "NUMBER_SENSE") {
    return <span className={className + " inline-flex items-center justify-center font-serif text-[15px] font-bold leading-none"}>Σ</span>;
  }
  return <span className={className + " inline-flex items-center justify-center font-serif text-[16px] font-bold leading-none"}>π</span>;
}
