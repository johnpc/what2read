import { useMemo, useState } from "react";
import type { BallotPayload, RoundDetail, VotingMethod } from "@shared/types";
import { emptyBallot, isCast, rankingOf } from "@shared/ballot";
import { useSaveBallot } from "./useRounds";
import { useIdentity } from "@/features/access/useName";
import { createSaveQueue } from "./saveQueue";

/**
 * Local ballot draft that saves to the backend on every change. Saves are serialised so two quick
 * taps can't arrive out of order, and server copies are ignored while a save is in flight (the
 * draft is the truth until the server has it). A ranked ballot is only sent once every book is
 * ranked; until then it's a draft on this device.
 */
export function useBallot(detail: RoundDetail) {
  const { me } = useIdentity();
  const method: VotingMethod = detail.round.method;
  const count = detail.bookIds.length;
  const mine = detail.ballots.find((b) => b.voter === me)?.payload;
  const save = useSaveBallot(detail.round.id);

  // react-query's `mutate` is referentially stable, so the queue can hold it for the hook's life.
  const { mutate } = save;
  const [queue] = useState(() =>
    createSaveQueue<BallotPayload>((payload, done) => mutate(payload, { onSettled: done })),
  );

  const initial = useMemo<BallotPayload>(() => mine ?? emptyBallot(method), [mine, method]);
  // Compare by value: live refetches hand back equal ballots as new objects all the time.
  const initialKey = JSON.stringify(initial);

  const [draft, setDraft] = useState<BallotPayload>(initial);
  const [seededFrom, setSeededFrom] = useState(initialKey);
  if (seededFrom !== initialKey) {
    // The server copy really changed (another tab, or our own save landing): adopt it, unless mid-save.
    setSeededFrom(initialKey);
    if (!queue.busy) setDraft(initial);
  }

  const complete = (p: BallotPayload): boolean => method !== "ranked" || rankingOf(p).length === count;

  const update = (next: BallotPayload): void => {
    setDraft(next);
    if (complete(next)) queue.push(next);
  };

  const ranking = rankingOf(draft);
  const unranked = detail.bookIds.filter((id) => !ranking.includes(id));

  return {
    method,
    draft,
    update,
    ranking,
    unranked,
    /** Saved on the server (ranked: only once every book is ranked). */
    cast: isCast(method, draft, count) && complete(draft),
    /** Ranked only: how many still to place before the ballot counts. */
    remaining: method === "ranked" ? unranked.length : 0,
    saving: save.isPending || queue.busy,
    error: save.error?.message ?? null,
  };
}
