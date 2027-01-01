import { Link } from "react-router";
import type { Round } from "@shared/types";
import { METHODS } from "@shared/ballot";
import { useBooks } from "@/features/books/useBooks";
import { whenPhrase } from "@/features/home/nextUp";

export function RoundList({ rounds, emptyText }: { rounds: Round[]; emptyText: string }) {
  const { books } = useBooks();
  const titleOf = (id: string | null): string => books.find((b) => b.id === id)?.title ?? "";
  if (rounds.length === 0) return emptyText ? <p className="text-muted">{emptyText}</p> : null;
  return (
    <ul className="flex flex-col gap-2">
      {rounds.map((r) => (
        <li key={r.id}>
          <Link to={`/rounds/${r.id}`} className="card flex items-center justify-between gap-3 p-4 hover:border-muted">
            <div>
              <p className="font-semibold">{r.title}</p>
              <p className="text-xs text-muted">
                {METHODS.find((m) => m.id === r.method)?.name} · started by {r.createdBy} ·{" "}
                {new Date(r.createdAt).toLocaleDateString()}
                {r.status === "open" && r.closesAt ? ` · closes ${whenPhrase(r.closesAt)}` : ""}
                {r.autoClosed ? " · auto-closed" : ""}
              </p>
            </div>
            <div className="text-right text-sm">
              {r.status === "open" ? (
                <span className="chip border-accent/50 text-accent">voting open</span>
              ) : (
                <span className="text-muted">→ {titleOf(r.winnerBookId) || "no winner"}</span>
              )}
            </div>
          </Link>
        </li>
      ))}
    </ul>
  );
}
