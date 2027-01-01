import { useState, type ReactNode } from "react";
import type { Book } from "@shared/types";
import { formatAuthors, formatDuration, formatRating } from "@shared/format";
import { Who } from "@/components/Avatar";
import { RatingSummary } from "./Ratings";

type Props = {
  book: Book;
  /** Show who added / nominated it (the shelf does; a ballot list needn't). */
  showWho?: boolean;
  footer?: ReactNode;
  selected?: boolean;
  onClick?: () => void;
  compact?: boolean;
  /** Compact cards can expand on tap to show the blurb and genres. */
  expandable?: boolean;
};

export function BookCard({ book, showWho, footer, selected, onClick, compact, expandable }: Props) {
  const [open, setOpen] = useState(false);
  const Wrapper = onClick ? "button" : "div";
  const length = formatDuration(book.audioSeconds);
  const rating = formatRating(book.rating, book.ratingsCount);
  const showDetails = !compact || open;
  return (
    <Wrapper
      onClick={onClick}
      // Inside the new-round form a bare <button> would submit it: picking a book must only toggle.
      {...(onClick ? { type: "button" as const } : {})}
      className={`card flex w-full overflow-hidden text-left transition ${onClick ? "hover:border-muted" : ""} ${
        selected ? "ring-2 ring-accent" : ""
      }`}
    >
      {book.coverUrl ? (
        <img
          src={book.coverUrl}
          alt=""
          loading="lazy"
          className={`${compact ? "w-16" : "w-24 sm:w-28"} shrink-0 self-stretch bg-panel-2 object-cover`}
        />
      ) : (
        <div className={`${compact ? "w-16" : "w-24 sm:w-28"} shrink-0 self-stretch bg-panel-2`} />
      )}
      <div className="flex min-w-0 flex-1 flex-col gap-2 p-4">
        <div>
          <h3 className="title-serif text-lg font-semibold leading-tight">{book.title}</h3>
          <p className="text-sm text-muted">
            {formatAuthors(book.authors)}
            {book.releaseYear ? ` · ${book.releaseYear}` : ""}
          </p>
          {/* The pitch is the most human thing on the shelf: it reads as the subtitle. */}
          {book.note && <p className="mt-1 text-sm text-fg/90">“{book.note}”</p>}
        </div>
        {showDetails && book.description && <p className="line-clamp-3 text-sm text-muted">{book.description}</p>}
        <div className="flex flex-wrap gap-1.5">
          {length && <span className="chip border-accent/40 text-accent">🎧 {length}</span>}
          {!length && book.hasAudiobook && <span className="chip">🎧 audiobook</span>}
          {book.pages && <span className="chip">{book.pages} pages</span>}
          {rating && <span className="chip">{rating}</span>}
          {book.pickedAt && book.ratings.length > 0 && <RatingSummary book={book} />}
          {showDetails &&
            book.genres.slice(0, 2).map((g) => (
              <span key={g} className="chip">
                {g}
              </span>
            ))}
        </div>
        <div className="mt-auto flex items-center justify-between gap-2 pt-1 text-xs text-muted">
          <span className="min-w-0 truncate">
            {showWho &&
              (book.nominatedBy ? (
                <span className="inline-flex items-center gap-1 text-accent">
                  nominated by <Who name={book.nominatedBy} />
                </span>
              ) : (
                <span className="inline-flex items-center gap-1">
                  added by <Who name={book.addedBy} />
                </span>
              ))}
          </span>
          <span className="flex shrink-0 items-center gap-3">
            {compact && expandable && !onClick && (
              <button type="button" className="underline hover:text-fg" onClick={() => setOpen((o) => !o)}>
                {open ? "Less" : "More"}
              </button>
            )}
            {book.hardcoverUrl && (
              <a
                href={book.hardcoverUrl}
                target="_blank"
                rel="noreferrer"
                className="underline hover:text-fg"
                onClick={(e) => e.stopPropagation()}
              >
                Hardcover ↗
              </a>
            )}
          </span>
        </div>
        {footer}
      </div>
    </Wrapper>
  );
}
