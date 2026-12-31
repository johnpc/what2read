import { RequireName } from "@/components/RequireName";
import { LoadState } from "@/components/LoadState";
import { RoundList } from "@/features/rounds/RoundList";
import { useRounds } from "@/features/rounds/useRounds";
import { useBooks, useUnpickBook } from "@/features/books/useBooks";
import { BookCard } from "@/features/books/BookCard";

export function HistoryPage() {
  return (
    <RequireName>
      <div className="flex flex-col gap-10">
        <PastRounds />
        <PickedBooks />
      </div>
    </RequireName>
  );
}

function PastRounds() {
  const { closed, isLoading, isError, refetch } = useRounds();
  return (
    <section>
      <h2 className="mb-3 text-xl font-bold">Past rounds</h2>
      <LoadState isLoading={isLoading} isError={isError} onRetry={() => void refetch()}>
        <RoundList rounds={closed} emptyText="No rounds closed yet." />
      </LoadState>
    </section>
  );
}

function PickedBooks() {
  const { picked, isLoading, isError, refetch } = useBooks();
  const unpick = useUnpickBook();
  return (
    <section>
      <h2 className="mb-3 text-xl font-bold">
        Picked <span className="text-muted">({picked.length})</span>
      </h2>
      <LoadState
        isLoading={isLoading}
        isError={isError}
        onRetry={() => void refetch()}
        isEmpty={picked.length === 0}
        emptyTitle="Nothing picked yet"
      >
        <div className="grid gap-4 sm:grid-cols-2">
          {picked.map((b) => (
            <BookCard
              key={b.id}
              book={b}
              compact
              nominatorName={b.nominatedBy}
              footer={
                <button className="btn-ghost mt-2 self-end px-2 py-1 text-xs" onClick={() => unpick.mutate(b.id)}>
                  Back to the shelf
                </button>
              }
            />
          ))}
        </div>
      </LoadState>
    </section>
  );
}
