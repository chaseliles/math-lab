type Props = { id: string; className?: string };

function Svg({ children, className }: { children: React.ReactNode; className?: string }) {
  return (
    <svg
      className={className}
      width="28"
      height="28"
      viewBox="0 0 28 28"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
    >
      {children}
    </svg>
  );
}

export function LandContestIcon({ id, className }: Props) {
  switch (id) {
    case "NUMBER_SENSE":
      return (
        <Svg className={className}>
          <path d="M14 3 7 15h6l-1 10 9-14h-6z" fill="currentColor" stroke="none" />
        </Svg>
      );
    case "CALCULATOR":
      return (
        <Svg className={className}>
          <rect x="6.5" y="3.5" width="15" height="21" rx="2.5" />
          <rect x="9" y="6.5" width="10" height="4" rx="0.75" />
          <circle cx="10.5" cy="15" r="1" fill="currentColor" stroke="none" />
          <circle cx="14" cy="15" r="1" fill="currentColor" stroke="none" />
          <circle cx="17.5" cy="15" r="1" fill="currentColor" stroke="none" />
          <circle cx="10.5" cy="19.5" r="1" fill="currentColor" stroke="none" />
          <circle cx="14" cy="19.5" r="1" fill="currentColor" stroke="none" />
          <circle cx="17.5" cy="19.5" r="1" fill="currentColor" stroke="none" />
        </Svg>
      );
    case "MATHEMATICS":
      return (
        <Svg className={className}>
          <path d="M6 8h16M10 8v13M18 8v13" />
          <path d="M8 21h4M16 21h4" />
        </Svg>
      );
    case "SCIENCE":
      return (
        <Svg className={className}>
          <path d="M11 4h6M14 4v6l6 10a2 2 0 0 1-1.7 3H9.7A2 2 0 0 1 8 20l6-10" />
        </Svg>
      );
    case "ACCOUNTING":
      return (
        <Svg className={className}>
          <path d="M6 22V8l8-4 8 4v14" />
          <path d="M6 12h16M10 12v10M18 12v10" />
        </Svg>
      );
    case "COMPUTER_SCIENCE":
      return (
        <Svg className={className}>
          <path d="M10 8 6 14l4 6" />
          <path d="M18 8l4 6-4 6" />
          <path d="M15 7l-2 14" />
        </Svg>
      );
    case "CURRENT_ISSUES":
      return (
        <Svg className={className}>
          <circle cx="14" cy="14" r="9" />
          <path d="M5 14h18M14 5c3 3 3 15 0 18M14 5c-3 3-3 15 0 18" />
        </Svg>
      );
    case "LITERARY_CRITICISM":
      return (
        <Svg className={className}>
          <path d="M6 6h8a4 4 0 0 1 4 4v12H10a4 4 0 0 0-4 4V6z" />
          <path d="M18 6h4v16h-8" />
        </Svg>
      );
    case "SOCIAL_STUDIES":
      return (
        <Svg className={className}>
          <path d="M5 20h18" />
          <path d="M8 20V11l6-5 6 5v9" />
          <path d="M12 20v-5h4v5" />
        </Svg>
      );
    case "SPELLING":
      return (
        <Svg className={className}>
          <path d="M7 20V9l5-4 5 4v11" />
          <path d="M10 14h8M10 17h5" />
        </Svg>
      );
    default:
      return (
        <Svg className={className}>
          <circle cx="14" cy="14" r="8" />
        </Svg>
      );
  }
}
