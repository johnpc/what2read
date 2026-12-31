import type { BallotPayload, VotingMethod } from "./types";
import { approvedOf, pointsOf, rankingOf } from "./ballot";

export type BallotLine = { bookId: string; label: string };

/**
 * One person's ballot as an ordered list for display: ranked → "1.", "2."…; approval → "✓";
 * points → "7 pts". Empty when the ballot expresses nothing.
 */
export function describeBallot(method: VotingMethod, payload: BallotPayload | undefined): BallotLine[] {
  if (method === "ranked") return rankingOf(payload).map((bookId, i) => ({ bookId, label: `${i + 1}.` }));
  if (method === "approval") return approvedOf(payload).map((bookId) => ({ bookId, label: "✓" }));
  return Object.entries(pointsOf(payload))
    .filter(([, n]) => n > 0)
    .sort((a, b) => b[1] - a[1])
    .map(([bookId, n]) => ({ bookId, label: `${n} pt${n === 1 ? "" : "s"}` }));
}
