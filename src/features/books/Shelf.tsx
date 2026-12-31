import { Link } from "react-router";
import { useBooks, useRemoveBook } from "./useBooks";
import { useIdentity } from "@/features/access/useName";
import { BookCard } from "./BookCard";
import { LoadState } from "@/components/LoadState";

/** The unpicked nominations, newest first. */
export function Shelf() {
  const { shelf, isLoading, isError, refetch } = useBooks();
  const { me } = useIdentity();
  const remove = useRemoveBook();

  return (
    <section>
      <div className="mb-3 flex items-center justify-between">
        <h2 className="text-xl font-bold">
          The shelf <span className="text-muted">({shelf.length})</span>
        </h2>
        <Link to="/nominate" className="btn-primary">
          + Nominate
        </Link>
      </div>
      <LoadState
        isLoading={isLoading}
        isError={isError}
        onRetry={() => void refetch()}
        isEmpty={shelf.length === 0}
        emptyTitle="Nothing on the shelf"
        emptyHint="Nominate a book you'd like the group to read."
      >
        <div className="grid gap-4 sm:grid-cols-2">
          {shelf.map((b) => (
            <BookCard
              key={b.id}
              book={b}
              nominatorName={b.nominatedBy}
              footer={
                me === b.nominatedBy ? (
                  <button className="btn-danger mt-2 self-end px-2 py-1 text-xs" onClick={() => remove.mutate(b.id)}>
                    Remove
                  </button>
                ) : undefined
              }
            />
          ))}
        </div>
      </LoadState>
    </section>
  );
}
