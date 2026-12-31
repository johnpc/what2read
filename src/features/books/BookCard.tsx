import type { ReactNode } from "react";
import type { Book } from "@shared/types";
import { formatAuthors, formatDuration, formatRating } from "@shared/format";

type Props = {
  book: Book;
  /** Show who added / nominated it (the shelf does; a ballot list needn't). */
  showWho?: boolean;
  footer?: ReactNode;
  selected?: boolean;
  onClick?: () => void;
  compact?: boolean;
};

export function BookCard({ book, showWho, footer, selected, onClick, compact }: Props) {
  const Wrapper = onClick ? "button" : "div";
  const length = formatDuration(book.audioSeconds);
  const rating = formatRating(book.rating, book.ratingsCount);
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
        </div>
        {!compact && book.description && <p className="line-clamp-3 text-sm text-muted">{book.description}</p>}
        <div className="flex flex-wrap gap-1.5">
          {length && <span className="chip border-accent/40 text-accent">🎧 {length}</span>}
          {!length && book.hasAudiobook && <span className="chip">🎧 audiobook</span>}
          {book.pages && <span className="chip">{book.pages} pages</span>}
          {rating && <span className="chip">{rating}</span>}
          {!compact &&
            book.genres.slice(0, 2).map((g) => (
              <span key={g} className="chip">
                {g}
              </span>
            ))}
        </div>
        {book.note && <p className="text-sm italic text-fg/80">&ldquo;{book.note}&rdquo;</p>}
        <div className="mt-auto flex items-center justify-between pt-1 text-xs text-muted">
          <span>
            {showWho &&
              (book.nominatedBy ? (
                <span className="text-accent">nominated by {book.nominatedBy}</span>
              ) : (
                `added by ${book.addedBy}`
              ))}
          </span>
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
        </div>
        {footer}
      </div>
    </Wrapper>
  );
}
