import { Link } from "react-router";
import { usePromoteBook, useBooks, useRemoveBook, useWithdrawBook } from "./useBooks";
import { useIdentity } from "@/features/access/useName";
import { BookCard } from "./BookCard";
import { LoadState } from "@/components/LoadState";
import { replaceQuestion } from "./shelfModel";
import type { Book } from "@shared/types";

/** The shelf: everyone's one nomination for the next vote, and the suggestion bin below it. */
export function Shelf() {
  const { nominations, bin, mine, isLoading, isError, refetch } = useBooks();
  const { me } = useIdentity();
  const remove = useRemoveBook();
  const promote = usePromoteBook();
  const withdraw = useWithdrawBook();

  const lineUp = (book: Book): void => {
    if (mine && mine.id !== book.id && !confirm(replaceQuestion(mine, book.title))) return;
    promote.mutate(book.id);
  };

  return (
    <div className="flex flex-col gap-10">
      <section>
        <div className="mb-3 flex items-center justify-between">
          <h2 className="text-xl font-bold">
            Lined up for the next vote <span className="text-muted">({nominations.length})</span>
          </h2>
          <Link to="/nominate" className="btn-primary">
            + Nominate
          </Link>
        </div>
        <p className="mb-3 text-sm text-muted" data-testid="my-nomination">
          {mine ? (
            <>
              Your nomination: <strong className="text-fg">{mine.title}</strong>. One book each; lining up another
              replaces it.
            </>
          ) : (
            "You haven't lined up a book for the next vote. Nominate one, or promote something from the suggestion bin."
          )}
        </p>
        <LoadState
          isLoading={isLoading}
          isError={isError}
          onRetry={() => void refetch()}
          isEmpty={nominations.length === 0}
          emptyTitle="Nobody has lined up a book yet"
          emptyHint="Each person gets one nomination per vote."
        >
          <div className="grid gap-4 sm:grid-cols-2" data-testid="nominations">
            {nominations.map((b) => (
              <BookCard
                key={b.id}
                book={b}
                showWho
                footer={
                  b.nominatedBy === me ? (
                    <button className="btn-ghost mt-2 self-end px-2 py-1 text-xs" onClick={() => withdraw.mutate(b.id)}>
                      Withdraw to the bin
                    </button>
                  ) : undefined
                }
              />
            ))}
          </div>
        </LoadState>
      </section>

      <section>
        <h2 className="mb-1 text-xl font-bold">
          Suggestion bin <span className="text-muted">({bin.length})</span>
        </h2>
        <p className="mb-3 text-sm text-muted">
          Soft suggestions for everyone to consider, now or for a future vote. Anyone can line one up as their
          nomination.
        </p>
        <LoadState
          isLoading={isLoading}
          isError={isError}
          onRetry={() => void refetch()}
          isEmpty={bin.length === 0}
          emptyTitle="The bin is empty"
          emptyHint="Add books you'd like the group to keep in mind."
        >
          <div className="grid gap-4 sm:grid-cols-2" data-testid="bin">
            {bin.map((b) => (
              <BookCard
                key={b.id}
                book={b}
                showWho
                compact
                footer={
                  <div className="mt-2 flex justify-end gap-2">
                    {b.addedBy === me && (
                      <button className="btn-danger px-2 py-1 text-xs" onClick={() => remove.mutate(b.id)}>
                        Remove
                      </button>
                    )}
                    <button className="btn-ghost px-2 py-1 text-xs" onClick={() => lineUp(b)}>
                      Line up for the vote
                    </button>
                  </div>
                }
              />
            ))}
          </div>
        </LoadState>
      </section>
    </div>
  );
}
