import { useMemo, useState } from "react";
import type { BallotPayload, RoundDetail, VotingMethod } from "@shared/types";
import { emptyBallot, isCast, rankingOf } from "@shared/ballot";
import { useSaveBallot } from "./useRounds";
import { useIdentity } from "@/features/access/useName";
import { createSaveQueue } from "./saveQueue";

/**
 * Local ballot draft that saves to the backend on every change. Saves are serialised so two quick
 * taps can't arrive out of order, and server copies are ignored while a save is in flight (the
 * draft is the truth until the server has it).
 */
export function useBallot(detail: RoundDetail) {
  const { me } = useIdentity();
  const method: VotingMethod = detail.round.method;
  const mine = detail.ballots.find((b) => b.voter === me)?.payload;
  const save = useSaveBallot(detail.round.id);

  // react-query's `mutate` is referentially stable, so the queue can hold it for the hook's life.
  const { mutate } = save;
  const [queue] = useState(() =>
    createSaveQueue<BallotPayload>((payload, done) => mutate(payload, { onSettled: done })),
  );

  const initial = useMemo<BallotPayload>(() => mine ?? emptyBallot(method), [mine, method]);

  const [draft, setDraft] = useState<BallotPayload>(initial);
  const [seededFrom, setSeededFrom] = useState(initial);
  if (seededFrom !== initial) {
    // A fresh server copy arrived (or another tab changed it): adopt it, unless we're mid-save.
    setSeededFrom(initial);
    if (!queue.busy) setDraft(initial);
  }

  const update = (next: BallotPayload): void => {
    setDraft(next);
    queue.push(next);
  };

  const ranking = rankingOf(draft);
  const unranked = detail.bookIds.filter((id) => !ranking.includes(id));

  return {
    method,
    draft,
    update,
    ranking,
    unranked,
    cast: isCast(method, draft),
    saving: save.isPending || queue.busy,
    error: save.error?.message ?? null,
  };
}
