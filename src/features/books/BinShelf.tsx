import { useState } from "react";
import type { Book } from "@shared/types";
import { BookCard } from "./BookCard";

type Props = {
  bin: Book[];
  me: string;
  onLineUp: (book: Book) => void;
  onRemove: (book: Book) => void;
};

const COLLAPSE_AT = 6;

/** The suggestion bin: full cards when small; a horizontal cover shelf when it grows. */
export function BinShelf({ bin, me, onLineUp, onRemove }: Props) {
  const [expanded, setExpanded] = useState(false);
  const shelfMode = bin.length > COLLAPSE_AT && !expanded;
  if (shelfMode)
    return (
      <div className="flex flex-col gap-3">
        <ul className="flex gap-3 overflow-x-auto pb-2" data-testid="bin" aria-label="Suggestion bin shelf">
          {bin.map((b) => (
            <li key={b.id} className="group relative w-28 shrink-0">
              {b.coverUrl ? (
                <img
                  src={b.coverUrl}
                  alt={b.title}
                  loading="lazy"
                  className="h-40 w-28 rounded-lg bg-panel-2 object-cover shadow"
                />
              ) : (
                <div className="flex h-40 w-28 items-center justify-center rounded-lg bg-panel-2 p-2 text-center text-xs text-muted">
                  {b.title}
                </div>
              )}
              <p className="mt-1 truncate text-xs" title={b.title}>
                {b.title}
              </p>
              <button
                type="button"
                className="btn-ghost mt-1 w-full px-2 py-1 text-[11px]"
                onClick={() => onLineUp(b)}
                aria-label={`Line up ${b.title} for the vote`}
              >
                Line up
              </button>
            </li>
          ))}
        </ul>
        <button type="button" className="self-start text-sm text-muted underline" onClick={() => setExpanded(true)}>
          Show all {bin.length} as cards
        </button>
      </div>
    );
  return (
    <div className="flex flex-col gap-3">
      <div className="grid gap-4 sm:grid-cols-2" data-testid="bin">
        {bin.map((b) => (
          <BookCard
            key={b.id}
            book={b}
            showWho
            compact
            expandable
            footer={
              <div className="mt-2 flex justify-end gap-2">
                {b.addedBy === me && (
                  <button type="button" className="btn-danger px-2 py-1 text-xs" onClick={() => onRemove(b)}>
                    Remove
                  </button>
                )}
                <button type="button" className="btn-ghost px-2 py-1 text-xs" onClick={() => onLineUp(b)}>
                  Line up for the vote
                </button>
              </div>
            }
          />
        ))}
      </div>
      {bin.length > COLLAPSE_AT && (
        <button type="button" className="self-start text-sm text-muted underline" onClick={() => setExpanded(false)}>
          Collapse to a shelf
        </button>
      )}
    </div>
  );
}
