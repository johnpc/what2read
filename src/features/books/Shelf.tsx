import { useState } from "react";
import { Link } from "react-router";
import { usePromoteBook, useBooks, useRemoveBook, useWithdrawBook } from "./useBooks";
import { useIdentity } from "@/features/access/useName";
import { BookCard } from "./BookCard";
import { LoadState } from "@/components/LoadState";
import { EmptyState } from "@/components/EmptyState";
import { SlotHero } from "./SlotHero";
import { BinShelf } from "./BinShelf";
import { ReplaceSheet } from "./ReplaceSheet";
import { lengthBalance } from "./shelfModel";
import { formatDuration } from "@shared/format";
import type { Book } from "@shared/types";
import { useRounds } from "@/features/rounds/useRounds";

/** The shelf: your nomination as the hero, everyone else's nominations, and the suggestions. */
export function Shelf() {
  const { nominations, bin, mine, isLoading, isError, refetch } = useBooks();
  const { open } = useRounds();
  const { me } = useIdentity();
  const remove = useRemoveBook();
  const promote = usePromoteBook();
  const withdraw = useWithdrawBook();
  const [pendingSwap, setPendingSwap] = useState<Book | null>(null);
  const lockedIds = new Set(open.flatMap((r) => r.bookIds));
  const mineLocked = !!mine && lockedIds.has(mine.id);

  const lineUp = (book: Book): void => {
    if (mine && mine.id !== book.id) setPendingSwap(book);
    else promote.mutate(book.id);
  };
  const others = nominations.filter((b) => b.nominatedBy !== me);
  const balance = lengthBalance(nominations);

  return (
    <div className="flex flex-col gap-10">
      <section className="flex flex-col gap-4">
        <SlotHero mine={mine} me={me} locked={mineLocked} onWithdraw={() => mine && withdraw.mutate(mine.id)} />
        <div className="flex items-baseline justify-between">
          <h2 className="text-xl font-bold">
            Nominations <span className="text-muted">({nominations.length})</span>
          </h2>
          {balance.withLength > 0 && (
            <p className="text-xs text-muted" data-testid="length-balance">
              🎧 {formatDuration(balance.totalSeconds)} total · avg {formatDuration(balance.avgSeconds)}
              {balance.withLength < nominations.length
                ? ` · ${nominations.length - balance.withLength} without a length`
                : ""}
            </p>
          )}
        </div>
        <LoadState
          isLoading={isLoading}
          isError={isError}
          onRetry={() => void refetch()}
          isEmpty={others.length === 0}
          empty={
            <EmptyState
              kind="shelf"
              title={mine ? "Just you so far" : "No nominations yet"}
              hint="Each person nominates one book per vote. Share the link and get the others in."
            />
          }
        >
          <div className="grid gap-4 sm:grid-cols-2" data-testid="nominations">
            {others.map((b) => (
              <BookCard key={b.id} book={b} showWho compact expandable />
            ))}
          </div>
        </LoadState>
      </section>

      <section>
        <div className="mb-1 flex items-baseline justify-between">
          <h2 className="text-xl font-bold">
            Suggestions <span className="text-muted">({bin.length})</span>
          </h2>
          <Link to="/explore" className="text-sm text-muted underline">
            Find ideas in Explore
          </Link>
        </div>
        <p className="mb-3 text-sm text-muted">
          Books anyone thinks the club should consider, now or later. Anyone can nominate one of them.
        </p>
        <LoadState
          isLoading={isLoading}
          isError={isError}
          onRetry={() => void refetch()}
          isEmpty={bin.length === 0}
          empty={
            <EmptyState
              kind="bin"
              title="No suggestions yet"
              hint="Suggest books you'd like the group to keep in mind."
              action={
                <Link to="/explore" className="btn-ghost">
                  Find a book to suggest
                </Link>
              }
            />
          }
        >
          <BinShelf bin={bin} me={me} onLineUp={lineUp} onRemove={(b) => remove.mutate(b.id)} />
        </LoadState>
      </section>

      {pendingSwap && mine && (
        <ReplaceSheet
          current={mine}
          next={pendingSwap}
          onCancel={() => setPendingSwap(null)}
          onConfirm={() => {
            promote.mutate(pendingSwap.id);
            setPendingSwap(null);
          }}
        />
      )}
    </div>
  );
}
