import { RequireName } from "@/components/RequireName";
import { LoadState } from "@/components/LoadState";
import { EmptyState } from "@/components/EmptyState";
import { RoundList } from "@/features/rounds/RoundList";
import { useRounds } from "@/features/rounds/useRounds";
import { useBooks, useSetDone, useUnpickBook } from "@/features/books/useBooks";
import { BookCard } from "@/features/books/BookCard";
import { Who } from "@/components/Avatar";
import { RatingsPanel } from "@/features/books/Ratings";

export function HistoryPage() {
  return (
    <RequireName>
      <div className="flex flex-col gap-10">
        <ReadBooks />
        <PastRounds />
      </div>
    </RequireName>
  );
}

function PastRounds() {
  const { closed, isLoading, isError, refetch } = useRounds();
  return (
    <section>
      <h2 className="mb-3 text-xl font-bold">Past votes</h2>
      <LoadState
        isLoading={isLoading}
        isError={isError}
        onRetry={() => void refetch()}
        isEmpty={closed.length === 0}
        empty={
          <EmptyState
            kind="history"
            title="No votes closed yet"
            hint="Every finished vote and its ballots will live here."
          />
        }
      >
        <RoundList rounds={closed} emptyText="" />
      </LoadState>
    </section>
  );
}

function ReadBooks() {
  const { read, reading, isLoading, isError, refetch } = useBooks();
  const unpick = useUnpickBook();
  const setDone = useSetDone();
  return (
    <section>
      <h2 className="mb-3 text-xl font-bold">
        Read <span className="text-muted">({read.length})</span>
      </h2>
      <LoadState
        isLoading={isLoading}
        isError={isError}
        onRetry={() => void refetch()}
        isEmpty={read.length === 0}
        empty={
          <EmptyState
            kind="reading"
            title="Nothing finished yet"
            hint={
              reading.length
                ? `“${reading[0]!.title}” is the current read; mark it done from Now when the club is through.`
                : "The club's finished books will stack up here."
            }
          />
        }
      >
        <div className="grid gap-4 sm:grid-cols-2" data-testid="read-list">
          {read.map((b) => (
            <BookCard
              key={b.id}
              book={b}
              compact
              expandable
              showWho
              footer={
                <div className="mt-2 flex flex-col gap-2">
                  <RatingsPanel book={b} />
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted">
                    <span className="flex flex-wrap items-center gap-1">
                      {b.doneAt ? `done ${new Date(b.doneAt).toLocaleDateString()}` : ""}
                      {b.finishedBy.length > 0 && (
                        <>
                          {" · finished by"}
                          {b.finishedBy.map((n) => (
                            <Who key={n} name={n} />
                          ))}
                        </>
                      )}
                    </span>
                    <span className="flex gap-2">
                      <button
                        className="btn-ghost px-2 py-1 text-xs"
                        onClick={() => setDone.mutate({ bookId: b.id, done: false })}
                      >
                        Still reading it
                      </button>
                      <button className="btn-ghost px-2 py-1 text-xs" onClick={() => unpick.mutate(b.id)}>
                        Put back in the bin
                      </button>
                    </span>
                  </div>
                </div>
              }
            />
          ))}
        </div>
      </LoadState>
    </section>
  );
}
