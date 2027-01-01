import { useState } from "react";
import { Link } from "react-router";
import type { Book } from "@shared/types";
import { formatAuthors, formatDuration } from "@shared/format";
import { useMarkFinished, useSetDone, useSetMeeting } from "./useBooks";
import { useIdentity } from "@/features/access/useName";
import { Who } from "@/components/Avatar";
import { fromLocalInput, toLocalInput, whenPhrase } from "@/features/home/nextUp";
import { RatingsPanel } from "./Ratings";

/** The book the club is reading: who has finished, the meeting date, and "we're done → next vote". */
export function ReadingNow({ book, canStartVote }: { book: Book; canStartVote: boolean }) {
  const { me } = useIdentity();
  const finish = useMarkFinished();
  const done = useSetDone();
  const meeting = useSetMeeting();
  const [editing, setEditing] = useState(false);
  const finished = book.finishedBy.includes(me);
  const length = formatDuration(book.audioSeconds);
  return (
    <section id="reading" className="card flex flex-col gap-4 border-accent/40 p-5" data-testid="reading-now">
      <div className="flex gap-4">
        {book.coverUrl ? (
          <img src={book.coverUrl} alt="" className="h-36 w-24 shrink-0 rounded-lg bg-panel-2 object-cover shadow" />
        ) : (
          <div className="h-36 w-24 shrink-0 rounded-lg bg-panel-2" />
        )}
        <div className="min-w-0 flex-1">
          <p className="text-xs uppercase tracking-wide text-accent">We&apos;re reading</p>
          <h2 className="title-serif text-2xl font-semibold leading-tight">{book.title}</h2>
          <p className="text-sm text-muted">
            {formatAuthors(book.authors)}
            {length ? ` · 🎧 ${length}` : ""}
            {book.pages ? ` · ${book.pages} pages` : ""}
            {book.nominatedBy ? ` · nominated by ${book.nominatedBy}` : ""}
          </p>
          <div className="mt-2 flex flex-wrap items-center gap-2 text-sm">
            <span className="text-muted">Meeting:</span>
            {editing ? (
              <input
                type="datetime-local"
                className="input max-w-60"
                defaultValue={toLocalInput(book.meetingAt)}
                aria-label="Meeting date"
                autoFocus
                onBlur={(e) => {
                  setEditing(false);
                  const next = fromLocalInput(e.target.value);
                  if (next !== book.meetingAt) meeting.mutate({ bookId: book.id, meetingAt: next });
                }}
                onKeyDown={(e) => {
                  if (e.key === "Enter") (e.target as HTMLInputElement).blur();
                }}
              />
            ) : (
              <button type="button" className="underline hover:text-fg" onClick={() => setEditing(true)}>
                {book.meetingAt ? whenPhrase(book.meetingAt) : "set a date"}
              </button>
            )}
          </div>
        </div>
      </div>
      <RatingsPanel book={book} />
      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          className={finished ? "btn-ghost" : "btn-primary"}
          onClick={() => finish.mutate({ bookId: book.id, finished: !finished })}
        >
          {finished ? "✓ I finished it" : "I finished it"}
        </button>
        <span className="text-sm text-muted">
          {book.finishedBy.length === 0 ? "Nobody has finished yet." : `${book.finishedBy.length} finished:`}
        </span>
        <span className="flex flex-wrap gap-1.5" aria-label="Finished">
          {book.finishedBy.map((n) => (
            <span key={n} className="chip border-ok/40">
              <Who name={n} me={me} />
            </span>
          ))}
        </span>
        <span className="ml-auto flex gap-2">
          <button
            type="button"
            className="btn-ghost px-3 py-1 text-xs"
            onClick={() => {
              if (confirm(`Mark “${book.title}” as done for the club? It moves to Read, and the next vote can start.`))
                done.mutate({ bookId: book.id, done: true });
            }}
          >
            We&apos;re done with it
          </button>
          {canStartVote && (
            <Link to="/rounds/new" className="btn-ghost px-3 py-1 text-xs">
              Start the next vote
            </Link>
          )}
        </span>
      </div>
    </section>
  );
}
