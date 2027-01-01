import { useMemo, useState } from "react";
import { useRoundDetail } from "./useRounds";
import { CloseRoundPanel } from "./CloseRoundPanel";
import { useBallot } from "./useBallot";
import { computeResults } from "@shared/results";
import { METHODS } from "@shared/ballot";
import { BallotEditor } from "./BallotEditor";
import { RoundResults } from "./RoundResults";
import { VoterList } from "./VoterList";
import { BallotsPanel } from "./BallotsPanel";
import { useBooks } from "@/features/books/useBooks";
import { useIdentity } from "@/features/access/useName";
import { BookCard } from "@/features/books/BookCard";
import { LoadState } from "@/components/LoadState";
import { Who } from "@/components/Avatar";
import { whenPhrase } from "@/features/home/nextUp";
import type { Book, RoundDetail } from "@shared/types";
import { participants } from "./participants";

export function RoundView({ roundId }: { roundId: string }) {
  const detail = useRoundDetail(roundId);
  const { books, isLoading: booksLoading } = useBooks();
  const booksById = useMemo(() => new Map(books.map((b) => [b.id, b])), [books]);
  return (
    <LoadState
      isLoading={detail.isPending || booksLoading}
      isError={detail.isError}
      onRetry={() => void detail.refetch()}
    >
      {detail.data && <RoundBody detail={detail.data} booksById={booksById} />}
    </LoadState>
  );
}

function RoundBody({ detail, booksById }: { detail: RoundDetail; booksById: Map<string, Book> }) {
  const { round } = detail;
  const { me } = useIdentity();
  const [closing, setClosing] = useState(false);
  const method = METHODS.find((m) => m.id === round.method);
  const results = useMemo(
    () => computeResults(round.method, detail.bookIds, detail.ballots),
    [round.method, detail.bookIds, detail.ballots],
  );
  const showResults = round.status === "closed" || !round.secret;
  const winner = round.winnerBookId ? booksById.get(round.winnerBookId) : undefined;
  const voted = new Set(detail.voters.map((v) => v.voter));
  const waitingOn = participants(detail, booksById).filter((n) => !voted.has(n));

  return (
    <div className="flex flex-col gap-6">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-sm text-muted">
            {method?.name} · {round.secret ? "secret ballot" : "open ballot"} · {round.status}
            {round.status === "open" && round.closesAt ? ` · closes ${whenPhrase(round.closesAt)}` : ""}
            {round.autoClosed ? " · closed automatically at the deadline" : ""}
          </p>
          <h1 className="text-3xl font-bold">{round.title}</h1>
        </div>
        <VoterList voters={detail.voters} />
      </header>

      {winner && (
        <div className="card border-accent/50 bg-accent/10 p-5">
          <p className="text-sm text-accent">We&apos;re reading</p>
          <p className="title-serif text-2xl font-bold">{winner.title}</p>
          {winner.authors.length > 0 && <p className="text-muted">{winner.authors.join(", ")}</p>}
        </div>
      )}

      {round.status === "open" && (
        <section className="card p-5" id="ballot">
          <h2 className="mb-3 text-lg font-semibold">Your ballot</h2>
          <BallotSection detail={detail} booksById={booksById} />
        </section>
      )}

      {round.status === "open" && waitingOn.length > 0 && (
        <p className="flex flex-wrap items-center gap-2 text-sm text-muted" data-testid="waiting-on">
          Waiting on
          {waitingOn.map((n) => (
            <span key={n} className="chip">
              <Who name={n} me={me} />
            </span>
          ))}
        </p>
      )}

      {showResults && (
        <section className="card p-5">
          <h2 className="mb-3 text-lg font-semibold">{round.status === "closed" ? "Results" : "Live tally"}</h2>
          <RoundResults results={results} booksById={booksById} voterCount={detail.ballots.length} />
        </section>
      )}

      {showResults && (
        <section className="card p-5">
          <h2 className="mb-1 text-lg font-semibold">Everyone&apos;s ballots</h2>
          <p className="mb-3 text-sm text-muted">
            {round.method === "ranked"
              ? "Each person's order, favourite first."
              : round.method === "approval"
                ? "What each person ticked."
                : "How each person spent their points."}
          </p>
          <BallotsPanel method={round.method} ballots={detail.ballots} booksById={booksById} me={me} />
        </section>
      )}

      <section>
        <h2 className="mb-3 text-lg font-semibold">The books</h2>
        <div className="grid gap-3 sm:grid-cols-2">
          {detail.bookIds.map((id) => {
            const book = booksById.get(id);
            return book ? <BookCard key={id} book={book} compact expandable showWho /> : null;
          })}
        </div>
      </section>

      {round.status === "open" &&
        (closing ? (
          <CloseRoundPanel
            roundId={round.id}
            winners={results.winners}
            bookIds={detail.bookIds}
            booksById={booksById}
            voterCount={detail.voters.length}
            canDelete={round.createdBy === me}
          />
        ) : (
          <div className="flex items-center justify-between text-sm text-muted">
            <span>
              {round.closesAt
                ? `Closes itself ${whenPhrase(round.closesAt)}; anyone may close it sooner.`
                : "Anyone may close the round once enough people have voted."}
            </span>
            <button type="button" className="btn-ghost px-3 py-1 text-xs" onClick={() => setClosing(true)}>
              Close…
            </button>
          </div>
        ))}
    </div>
  );
}

function BallotSection({ detail, booksById }: { detail: RoundDetail; booksById: Map<string, Book> }) {
  const ballot = useBallot(detail);
  return (
    <div className="flex flex-col gap-3">
      <BallotEditor ballot={ballot} booksById={booksById} bookIds={detail.bookIds} />
      <p className="text-xs text-muted">
        {ballot.error ? (
          <span className="text-danger">{ballot.error}</span>
        ) : ballot.saving ? (
          "Saving…"
        ) : ballot.cast ? (
          "Saved. Change it any time before the round closes."
        ) : ballot.method === "ranked" && ballot.remaining > 0 && ballot.ranking.length > 0 ? (
          <span className="text-warn">
            Rank {ballot.remaining} more book{ballot.remaining === 1 ? "" : "s"} to cast your ballot. Every book must be
            ranked.
          </span>
        ) : (
          "Nothing cast yet."
        )}
      </p>
    </div>
  );
}
