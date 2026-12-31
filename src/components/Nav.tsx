import { Link, useLocation } from "react-router";
import { useName } from "@/features/access/useName";

const links = [
  { href: "/", label: "Now" },
  { href: "/nominate", label: "Nominate" },
  { href: "/explore", label: "Explore" },
  { href: "/history", label: "History" },
] as const;

export function Nav() {
  const { me } = useName();
  const path = useLocation().pathname;
  return (
    <header className="sticky top-0 z-40 border-b border-line bg-ink/80 backdrop-blur">
      <div className="mx-auto flex h-14 w-full max-w-5xl items-center justify-between px-4">
        <Link to="/" className="font-mono text-lg font-bold tracking-tight">
          <span className="text-accent">what</span>2<span className="text-accent-2">read</span>
        </Link>
        {me && (
          <nav className="flex items-center gap-1 text-sm">
            {links.map((l) => (
              <Link
                key={l.href}
                to={l.href}
                className={`rounded-lg px-3 py-1.5 ${path === l.href ? "bg-panel-2 text-fg" : "text-muted hover:text-fg"}`}
              >
                {l.label}
              </Link>
            ))}
            <Link
              to="/who"
              className="ml-2 max-w-32 truncate rounded-lg px-3 py-1.5 text-muted hover:text-fg"
              aria-label="Who am I"
            >
              {me}
            </Link>
          </nav>
        )}
      </div>
    </header>
  );
}
