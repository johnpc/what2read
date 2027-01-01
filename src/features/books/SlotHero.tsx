import { Link } from "react-router";
import type { Book } from "@shared/types";
import { formatAuthors, formatDuration } from "@shared/format";

type Props = { mine: Book | null; locked: boolean; onWithdraw: () => void };

/** Your one nomination as the hero of the shelf: a cover with Swap/Withdraw, or an invitation to line one up. */
export function SlotHero({ mine, locked, onWithdraw }: Props) {
  if (!mine)
    return (
      <Link
        to="/nominate"
        data-testid="slot-hero"
        className="flex items-center gap-4 rounded-2xl border-2 border-dashed border-line bg-panel/60 p-5 transition hover:border-accent"
      >
        <div className="flex h-24 w-16 shrink-0 items-center justify-center rounded-lg border border-dashed border-line text-2xl text-muted">
          +
        </div>
        <div>
          <p className="text-lg font-semibold">Line up your book</p>
          <p className="text-sm text-muted">
            One nomination each for the next vote. Search Hardcover, or promote something from the suggestion bin below.
          </p>
        </div>
      </Link>
    );
  const length = formatDuration(mine.audioSeconds);
  return (
    <div data-testid="slot-hero" className="card flex items-center gap-4 border-accent/40 p-4">
      {mine.coverUrl ? (
        <img
          src={mine.coverUrl}
          alt=""
          className="h-28 w-[4.7rem] shrink-0 rounded-lg bg-panel-2 object-cover shadow"
        />
      ) : (
        <div className="h-28 w-[4.7rem] shrink-0 rounded-lg bg-panel-2" />
      )}
      <div className="min-w-0 flex-1">
        <p className="text-xs uppercase tracking-wide text-accent">Your nomination</p>
        <h3 className="title-serif truncate text-xl font-semibold">{mine.title}</h3>
        <p className="truncate text-sm text-muted">
          {formatAuthors(mine.authors)}
          {length ? ` · 🎧 ${length}` : ""}
          {mine.pages ? ` · ${mine.pages} pages` : ""}
        </p>
        <div className="mt-3 flex flex-wrap gap-2">
          {locked ? (
            <span className="chip border-warn/40 text-warn">in the open vote · locked until it closes</span>
          ) : (
            <>
              <Link to="/nominate" className="btn-ghost px-3 py-1 text-xs">
                Swap
              </Link>
              <button type="button" className="btn-ghost px-3 py-1 text-xs" onClick={onWithdraw}>
                Withdraw to the bin
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
