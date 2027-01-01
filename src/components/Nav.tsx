import { Link, useLocation } from "react-router";
import { useName } from "@/features/access/useName";
import { Avatar } from "./Avatar";

const links = [
  { href: "/", label: "Now", icon: "●" },
  { href: "/explore", label: "Explore", icon: "⌕" },
  { href: "/nominate", label: "Nominate", icon: "+" },
  { href: "/history", label: "History", icon: "◷" },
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
            <span className="hidden items-center gap-1 sm:flex">
              {links.map((l) => (
                <Link
                  key={l.href}
                  to={l.href}
                  className={`rounded-lg px-3 py-1.5 ${path === l.href ? "bg-panel-2 text-fg" : "text-muted hover:text-fg"}`}
                >
                  {l.label}
                </Link>
              ))}
            </span>
            <Link
              to="/who"
              className="ml-2 flex max-w-40 items-center gap-2 rounded-lg px-2 py-1.5 text-muted hover:text-fg"
              aria-label="Who am I"
            >
              <Avatar name={me} size={22} />
              <span className="truncate">{me}</span>
            </Link>
          </nav>
        )}
      </div>
    </header>
  );
}

/** Phones get a bottom tab bar; the top links hide below `sm`. */
export function BottomTabs() {
  const { me } = useName();
  const path = useLocation().pathname;
  if (!me) return null;
  return (
    <nav
      className="fixed inset-x-0 bottom-0 z-40 flex border-t border-line bg-ink/90 pb-[env(safe-area-inset-bottom)] backdrop-blur sm:hidden"
      aria-label="Sections"
    >
      {links.map((l) => (
        <Link
          key={l.href}
          to={l.href}
          className={`flex flex-1 flex-col items-center gap-0.5 py-2 text-[11px] ${path === l.href ? "text-accent" : "text-muted"}`}
          aria-current={path === l.href ? "page" : undefined}
        >
          <span className="text-base leading-none" aria-hidden="true">
            {l.icon}
          </span>
          {l.label}
        </Link>
      ))}
    </nav>
  );
}
