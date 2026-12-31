import type { Ballot, Book, VotingMethod } from "@shared/types";
import { describeBallot } from "@shared/describeBallot";

type Props = { method: VotingMethod; ballots: Ballot[]; booksById: Map<string, Book>; me: string };

/** Every person's ballot, in full: the order they ranked, what they ticked, how they spent points. */
export function BallotsPanel({ method, ballots, booksById, me }: Props) {
  if (ballots.length === 0) return <p className="text-sm text-muted">No ballots yet.</p>;
  const title = (id: string): string => booksById.get(id)?.title ?? "?";
  const sorted = [...ballots].sort((a, b) =>
    a.voter === me ? -1 : b.voter === me ? 1 : a.voter.localeCompare(b.voter),
  );
  return (
    <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3" aria-label="Everyone's ballots">
      {sorted.map((b) => {
        const lines = describeBallot(method, b.payload);
        return (
          <li key={b.voter} className="rounded-xl border border-line bg-panel-2 p-3" data-testid="ballot-card">
            <p className="mb-2 font-semibold">
              {b.voter}
              {b.voter === me && <span className="ml-1 text-xs font-normal text-muted">(you)</span>}
            </p>
            {lines.length === 0 ? (
              <p className="text-sm text-muted">left it blank</p>
            ) : (
              <ol className="flex flex-col gap-1 text-sm">
                {lines.map((l) => (
                  <li key={l.bookId} className="flex gap-2">
                    <span className="w-10 shrink-0 font-mono text-accent">{l.label}</span>
                    <span>{title(l.bookId)}</span>
                  </li>
                ))}
              </ol>
            )}
          </li>
        );
      })}
    </ul>
  );
}
