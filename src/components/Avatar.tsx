import { colorFor, initials } from "./avatarColor";

export function Avatar({ name, size = 24 }: { name: string; size?: number }) {
  return (
    <span
      aria-hidden="true"
      className="inline-flex shrink-0 items-center justify-center rounded-full font-semibold text-ink"
      style={{ width: size, height: size, fontSize: Math.max(9, Math.round(size * 0.42)), background: colorFor(name) }}
    >
      {initials(name)}
    </span>
  );
}

/** Avatar + name, for chips and lists. */
export function Who({ name, me, className = "" }: { name: string; me?: string; className?: string }) {
  return (
    <span className={`inline-flex items-center gap-1.5 ${className}`}>
      <Avatar name={name} size={20} />
      <span>{name}</span>
      {me === name && <span className="text-xs text-muted">(you)</span>}
    </span>
  );
}
