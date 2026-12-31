import type { Book } from "@shared/types";
import { POINTS_BUDGET } from "@shared/types";
import { approvedOf, moveInRanking, pointsOf, pointsSpent, setPoints, toggleApproved } from "@shared/ballot";
import type { useBallot } from "./useBallot";

type Ballot = ReturnType<typeof useBallot>;
type Props = { ballot: Ballot; booksById: Map<string, Book>; bookIds: string[] };

const title = (booksById: Map<string, Book>, id: string): string => booksById.get(id)?.title ?? "?";

export function BallotEditor({ ballot, booksById, bookIds }: Props) {
  if (ballot.method === "approval") return <ApprovalBallot ballot={ballot} booksById={booksById} bookIds={bookIds} />;
  if (ballot.method === "ranked") return <RankedBallot ballot={ballot} booksById={booksById} />;
  return <PointsBallot ballot={ballot} booksById={booksById} bookIds={bookIds} />;
}

function ApprovalBallot({ ballot, booksById, bookIds }: Props) {
  const approved = approvedOf(ballot.draft);
  return (
    <ul className="flex flex-col gap-2">
      {bookIds.map((id) => (
        <li key={id}>
          <label
            className={`flex cursor-pointer items-center gap-3 rounded-xl border p-3 ${approved.includes(id) ? "border-accent bg-accent/10" : "border-line"}`}
          >
            <input
              type="checkbox"
              checked={approved.includes(id)}
              onChange={() => ballot.update({ approved: toggleApproved(approved, id) })}
            />
            <span className="font-medium">{title(booksById, id)}</span>
          </label>
        </li>
      ))}
    </ul>
  );
}

function RankedBallot({ ballot, booksById }: Omit<Props, "bookIds">) {
  const rank = (next: string[]): void => ballot.update({ ranking: next });
  return (
    <div className="flex flex-col gap-4">
      <ol className="flex flex-col gap-2">
        {ballot.ranking.map((id, i) => (
          <li key={id} className="flex items-center gap-3 rounded-xl border border-accent/40 bg-accent/5 p-3">
            <span className="w-6 font-mono text-accent">{i + 1}</span>
            <span className="flex-1 font-medium">{title(booksById, id)}</span>
            <button
              type="button"
              className="btn-ghost px-2 py-1"
              aria-label="Move up"
              disabled={i === 0}
              onClick={() => rank(moveInRanking(ballot.ranking, id, -1))}
            >
              ↑
            </button>
            <button
              type="button"
              className="btn-ghost px-2 py-1"
              aria-label="Move down"
              disabled={i === ballot.ranking.length - 1}
              onClick={() => rank(moveInRanking(ballot.ranking, id, 1))}
            >
              ↓
            </button>
            <button
              type="button"
              className="btn-ghost px-2 py-1"
              aria-label="Remove from ranking"
              onClick={() => rank(ballot.ranking.filter((x) => x !== id))}
            >
              ×
            </button>
          </li>
        ))}
      </ol>
      {ballot.unranked.length > 0 && (
        <div>
          <p className="mb-2 text-sm text-muted">
            Not ranked yet (tap to add, in order of preference; every book must be ranked):
          </p>
          <ul className="flex flex-wrap gap-2">
            {ballot.unranked.map((id) => (
              <li key={id}>
                <button type="button" className="btn-ghost" onClick={() => rank([...ballot.ranking, id])}>
                  + {title(booksById, id)}
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}

function PointsBallot({ ballot, booksById, bookIds }: Props) {
  const points = pointsOf(ballot.draft);
  const left = POINTS_BUDGET - pointsSpent(points);
  return (
    <div className="flex flex-col gap-3">
      <p className="text-sm text-muted">
        <span className={left === 0 ? "text-accent" : "text-fg"}>{left}</span> of {POINTS_BUDGET} points left
      </p>
      <ul className="flex flex-col gap-2">
        {bookIds.map((id) => {
          const n = points[id] ?? 0;
          return (
            <li key={id} className="flex items-center gap-3 rounded-xl border border-line p-3">
              <span className="flex-1 font-medium">{title(booksById, id)}</span>
              <button
                type="button"
                className="btn-ghost px-3"
                aria-label="Fewer points"
                disabled={n === 0}
                onClick={() => ballot.update({ points: setPoints(points, id, n - 1) })}
              >
                −
              </button>
              <span className="w-6 text-center font-mono">{n}</span>
              <button
                type="button"
                className="btn-ghost px-3"
                aria-label="More points"
                disabled={left === 0}
                onClick={() => ballot.update({ points: setPoints(points, id, n + 1) })}
              >
                +
              </button>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
