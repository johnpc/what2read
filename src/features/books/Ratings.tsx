import { useState } from "react";
import type { Book } from "@shared/types";
import { RATING_NOTE_MAX } from "@shared/types";
import { STAR_WORDS, summarizeRatings } from "@shared/ratings";
import { useRateBook } from "./useBooks";
import { useIdentity } from "@/features/access/useName";
import { Who } from "@/components/Avatar";

/** Five tappable stars. `value` 0 = none. */
export function Stars({
  value,
  onPick,
  size = "text-2xl",
}: {
  value: number;
  onPick?: (n: number) => void;
  size?: string;
}) {
  const [hover, setHover] = useState(0);
  const shown = hover || value;
  return (
    <span
      className={`inline-flex ${size} leading-none`}
      role={onPick ? "radiogroup" : undefined}
      aria-label={onPick ? "Your rating" : undefined}
    >
      {[1, 2, 3, 4, 5].map((n) =>
        onPick ? (
          <button
            key={n}
            type="button"
            role="radio"
            aria-checked={value === n}
            aria-label={`${n} star${n === 1 ? "" : "s"}`}
            className={`px-0.5 transition ${n <= shown ? "text-accent" : "text-line"} hover:scale-110`}
            onMouseEnter={() => setHover(n)}
            onMouseLeave={() => setHover(0)}
            onClick={() => onPick(n)}
          >
            ★
          </button>
        ) : (
          <span key={n} className={n <= shown ? "text-accent" : "text-line"} aria-hidden="true">
            ★
          </span>
        ),
      )}
    </span>
  );
}

/** Average + count, compact, for cards. */
export function RatingSummary({ book }: { book: Book }) {
  const { avg, count } = summarizeRatings(book.ratings);
  if (avg === null) return null;
  return (
    <span className="inline-flex items-center gap-1 text-sm" data-testid="rating-summary">
      <Stars value={Math.round(avg)} size="text-base" />
      <strong>{avg.toFixed(1)}</strong>
      <span className="text-muted">from {count} of us</span>
    </span>
  );
}

/** Your stars + note, and everyone's takes. For the reading card and Read history. */
export function RatingsPanel({ book }: { book: Book }) {
  const { me } = useIdentity();
  const rate = useRateBook();
  const mine = book.ratings.find((r) => r.by === me);
  const [note, setNote] = useState(mine?.note ?? "");
  const [editingNote, setEditingNote] = useState(false);
  const { avg, count } = summarizeRatings(book.ratings);
  const others = book.ratings.filter((r) => r.by !== me).sort((a, b) => b.at.localeCompare(a.at));
  return (
    <div className="flex flex-col gap-3" data-testid="ratings">
      <div className="flex flex-wrap items-center gap-3">
        <Stars value={mine?.stars ?? 0} onPick={(n) => rate.mutate({ bookId: book.id, stars: n, note })} />
        <span className="text-sm text-muted">
          {mine ? `You: ${STAR_WORDS[mine.stars]}` : "Rate it"}
          {mine && (
            <>
              {" · "}
              <button type="button" className="underline hover:text-fg" onClick={() => setEditingNote(true)}>
                {mine.note ? "edit note" : "add a note"}
              </button>
              {" · "}
              <button
                type="button"
                className="underline hover:text-fg"
                onClick={() => rate.mutate({ bookId: book.id, stars: null, note: "" })}
              >
                clear
              </button>
            </>
          )}
        </span>
        {avg !== null && (
          <span className="ml-auto text-sm" data-testid="rating-summary">
            <strong>{avg.toFixed(1)}</strong> <span className="text-muted">avg from {count} of us</span>
          </span>
        )}
      </div>
      {editingNote && mine && (
        <form
          className="flex gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            rate.mutate({ bookId: book.id, stars: mine.stars, note: note.trim() });
            setEditingNote(false);
          }}
        >
          <input
            className="input"
            value={note}
            maxLength={RATING_NOTE_MAX}
            onChange={(e) => setNote(e.target.value)}
            placeholder="One line on what you thought"
            aria-label="Rating note"
            autoFocus
          />
          <button type="submit" className="btn-ghost">
            Save
          </button>
        </form>
      )}
      {(mine?.note || others.length > 0) && (
        <ul className="flex flex-col gap-2" aria-label="Everyone's ratings">
          {mine && mine.note && (
            <li className="flex items-start gap-2 text-sm">
              <Who name={me} me={me} />
              <Stars value={mine.stars} size="text-sm" />
              <span className="text-muted">“{mine.note}”</span>
            </li>
          )}
          {others.map((r) => (
            <li key={r.by} className="flex items-start gap-2 text-sm">
              <Who name={r.by} />
              <Stars value={r.stars} size="text-sm" />
              <span className="text-muted">{r.note ? `“${r.note}”` : STAR_WORDS[r.stars]}</span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
