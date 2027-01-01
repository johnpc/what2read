import type { ReactNode } from "react";

type Kind = "shelf" | "bin" | "vote" | "reading" | "history";

/** Small inline illustrations so empty sections feel intentional rather than broken. */
function Art({ kind }: { kind: Kind }) {
  const stroke = "currentColor";
  if (kind === "vote")
    return (
      <svg viewBox="0 0 64 64" className="h-16 w-16 text-accent-2" fill="none" stroke={stroke} strokeWidth="2">
        <rect x="10" y="22" width="44" height="30" rx="4" />
        <path d="M22 22v-6h20v6M26 36h12M32 30v12" strokeLinecap="round" />
      </svg>
    );
  if (kind === "reading")
    return (
      <svg viewBox="0 0 64 64" className="h-16 w-16 text-accent" fill="none" stroke={stroke} strokeWidth="2">
        <path d="M8 16c8-4 16-4 24 2 8-6 16-6 24-2v32c-8-4-16-4-24 2-8-6-16-6-24-2z" />
        <path d="M32 18v32" />
      </svg>
    );
  if (kind === "history")
    return (
      <svg viewBox="0 0 64 64" className="h-16 w-16 text-muted" fill="none" stroke={stroke} strokeWidth="2">
        <circle cx="32" cy="32" r="22" />
        <path d="M32 18v14l9 6" strokeLinecap="round" />
      </svg>
    );
  // shelf / bin: a row of books
  return (
    <svg viewBox="0 0 64 64" className="h-16 w-16 text-accent" fill="none" stroke={stroke} strokeWidth="2">
      <rect x="10" y="18" width="10" height="34" rx="1" />
      <rect x="23" y="12" width="10" height="40" rx="1" />
      <rect x="36" y="22" width="10" height="30" rx="1" transform="rotate(8 41 37)" />
      <path d="M6 54h52" strokeLinecap="round" />
    </svg>
  );
}

export function EmptyState({
  kind,
  title,
  hint,
  action,
}: {
  kind: Kind;
  title: string;
  hint?: ReactNode;
  action?: ReactNode;
}) {
  return (
    <div className="card flex flex-col items-center gap-2 p-8 text-center">
      <Art kind={kind} />
      <p className="text-lg font-semibold">{title}</p>
      {hint && <p className="max-w-md text-sm text-muted">{hint}</p>}
      {action && <div className="mt-2">{action}</div>}
    </div>
  );
}
