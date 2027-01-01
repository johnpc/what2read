import { Link } from "react-router";
import { useQueries } from "@tanstack/react-query";
import { RequireName } from "@/components/RequireName";
import { Shelf } from "@/features/books/Shelf";
import { ReadingNow } from "@/features/books/ReadingNow";
import { RoundList } from "@/features/rounds/RoundList";
import { useRounds } from "@/features/rounds/useRounds";
import { useBooks } from "@/features/books/useBooks";
import { useIdentity } from "@/features/access/useName";
import { fetchRoundDetail, roundKey } from "@/features/rounds/roundsApi";
import { LoadState } from "@/components/LoadState";
import { NextUpStrip } from "@/features/home/NextUpStrip";
import { nextUp } from "@/features/home/nextUp";
import { FirstRun } from "@/features/home/FirstRun";

export function HomePage() {
  return (
    <RequireName>
      <Now />
    </RequireName>
  );
}

function Now() {
  const { me } = useIdentity();
  const rounds = useRounds();
  const books = useBooks();
  // Who has voted in each open round, for the strip and the vote bar.
  const details = useQueries({
    queries: rounds.open.map((r) => ({
      queryKey: [...roundKey(r.id), me],
      queryFn: () => fetchRoundDetail(me, r.id),
      refetchInterval: 30_000,
    })),
  });
  const votersByRound = Object.fromEntries(
    rounds.open.map((r, i) => [r.id, details[i]?.data?.voters.map((v) => v.voter) ?? []]),
  );
  const state = nextUp(me, rounds.open, books.reading, books.nominations, books.mine, votersByRound);
  const ready = !rounds.isLoading && !books.isLoading;
  return (
    <div className="flex flex-col gap-8">
      <FirstRun />
      {ready && <NextUpStrip state={state} />}
      {books.reading[0] && (
        <ReadingNow book={books.reading[0]} canStartVote={rounds.open.length === 0 && books.nominations.length >= 2} />
      )}
      {(rounds.open.length > 0 || rounds.isError) && (
        <section>
          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-xl font-bold">Voting now</h2>
          </div>
          <LoadState isLoading={rounds.isLoading} isError={rounds.isError} onRetry={() => void rounds.refetch()}>
            <RoundList rounds={rounds.open} emptyText="" />
          </LoadState>
        </section>
      )}
      <Shelf />
      {rounds.open.length === 0 && books.nominations.length >= 2 && (
        <div className="flex justify-center">
          <Link to="/rounds/new" className="btn-primary">
            Start the vote · {books.nominations.length} books
          </Link>
        </div>
      )}
    </div>
  );
}
