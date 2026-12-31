import type { Ballot, VotingMethod } from "./types";
import { approvedOf, pointsOf, rankingOf } from "./ballot";
import {
  approvalTally,
  bordaTally,
  condorcetWinner,
  instantRunoff,
  leaders,
  pointsTally,
  type IrvResult,
  type Score,
} from "./tally";

export type RoundResults = {
  method: VotingMethod;
  /** Scores by the round's own method, best first. */
  scores: Score[];
  /** Winner(s) by the round's method; several on a tie, none with no votes. */
  winners: string[];
  /** Ranked rounds only: the alternative counts, to compare methods. */
  irv?: IrvResult;
  borda?: Score[];
  condorcet?: string | null;
};

export function computeResults(method: VotingMethod, bookIds: string[], ballots: Ballot[]): RoundResults {
  if (method === "approval") {
    const scores = approvalTally(
      bookIds,
      ballots.map((b) => approvedOf(b.payload)),
    );
    return { method, scores, winners: leaders(scores) };
  }
  if (method === "points") {
    const scores = pointsTally(
      bookIds,
      ballots.map((b) => pointsOf(b.payload)),
    );
    return { method, scores, winners: leaders(scores) };
  }
  const rankings = ballots.map((b) => rankingOf(b.payload)).filter((r) => r.length > 0);
  const irv = instantRunoff(bookIds, rankings);
  const borda = bordaTally(bookIds, rankings);
  const condorcet = condorcetWinner(bookIds, rankings);
  // Present IRV's final-round counts as the headline scores.
  const finalCounts = irv.rounds.at(-1)?.counts ?? [];
  const eliminated = bookIds
    .filter((id) => !finalCounts.some((c) => c.bookId === id))
    .map((bookId) => ({ bookId, score: 0 }));
  return {
    method,
    scores: [...finalCounts, ...eliminated],
    winners: irv.winner ? [irv.winner] : [],
    irv,
    borda,
    condorcet,
  };
}
