import { POINTS_BUDGET, type BallotPayload, type VotingMethod } from "./types";

export const METHODS: { id: VotingMethod; name: string; blurb: string }[] = [
  {
    id: "approval",
    name: "Approval",
    blurb: "Tick every book you'd happily read. Most ticks wins. Fast and hard to game.",
  },
  {
    id: "ranked",
    name: "Ranked choice",
    blurb: "Order the books. Decided by instant-runoff; Borda and Condorcet shown for comparison.",
  },
  {
    id: "points",
    name: `${POINTS_BUDGET} points`,
    blurb: `Spend ${POINTS_BUDGET} points across books however you like. Lets you shout for a favourite.`,
  },
];

export const emptyBallot = (method: VotingMethod): BallotPayload => {
  if (method === "approval") return { approved: [] };
  if (method === "ranked") return { ranking: [] };
  return { points: {} };
};

export const approvedOf = (p: BallotPayload | undefined): string[] => (p && "approved" in p ? p.approved : []);
export const rankingOf = (p: BallotPayload | undefined): string[] => (p && "ranking" in p ? p.ranking : []);
export const pointsOf = (p: BallotPayload | undefined): Record<string, number> => (p && "points" in p ? p.points : {});

export const pointsSpent = (points: Record<string, number>): number =>
  Object.values(points).reduce((sum, n) => sum + n, 0);

/**
 * A ballot counts as cast when it expresses at least one preference; a ranked ballot only when
 * every book in the round is ranked (`candidateCount`).
 */
export function isCast(method: VotingMethod, p: BallotPayload, candidateCount = 1): boolean {
  if (method === "approval") return approvedOf(p).length > 0;
  if (method === "ranked") return rankingOf(p).length > 0 && rankingOf(p).length >= candidateCount;
  return pointsSpent(pointsOf(p)) > 0;
}

export const toggleApproved = (list: string[], id: string): string[] =>
  list.includes(id) ? list.filter((x) => x !== id) : [...list, id];

export function moveInRanking(list: string[], id: string, delta: -1 | 1): string[] {
  const i = list.indexOf(id);
  const j = i + delta;
  if (i < 0 || j < 0 || j >= list.length) return list;
  const next = [...list];
  const a = next[i]!;
  next[i] = next[j]!;
  next[j] = a;
  return next;
}

export function setPoints(points: Record<string, number>, id: string, value: number): Record<string, number> {
  const clamped = Math.max(0, Math.floor(value));
  const others = pointsSpent({ ...points, [id]: 0 });
  const allowed = Math.min(clamped, POINTS_BUDGET - others);
  const next = { ...points, [id]: allowed };
  if (allowed === 0) delete next[id];
  return next;
}

/**
 * The server-side shape check (the Postgres trigger in what2play): returns the ids the ballot
 * names, or throws. `candidates` are the round's books.
 */
export function validateBallot(method: VotingMethod, payload: unknown, candidates: string[]): string[] {
  if (!payload || typeof payload !== "object" || Array.isArray(payload)) throw new Error("ballot must be an object");
  const p = payload as Record<string, unknown>;
  let ids: string[];
  if (method === "approval") {
    if (!Array.isArray(p.approved)) throw new Error('approval ballot needs an "approved" array');
    ids = p.approved.map(String);
  } else if (method === "ranked") {
    if (!Array.isArray(p.ranking)) throw new Error('ranked ballot needs a "ranking" array');
    ids = p.ranking.map(String);
  } else if (method === "points") {
    if (!p.points || typeof p.points !== "object" || Array.isArray(p.points))
      throw new Error('points ballot needs a "points" object');
    let total = 0;
    for (const v of Object.values(p.points as Record<string, unknown>)) {
      if (typeof v !== "number" || !Number.isInteger(v) || v < 0)
        throw new Error("points must be non-negative whole numbers");
      total += v;
    }
    if (total > POINTS_BUDGET) throw new Error(`at most ${POINTS_BUDGET} points per ballot`);
    ids = Object.keys(p.points);
  } else {
    throw new Error(`unknown voting method ${String(method)}`);
  }
  if (new Set(ids).size !== ids.length) throw new Error("a book appears twice on the ballot");
  const allowed = new Set(candidates);
  if (ids.some((id) => !allowed.has(id))) throw new Error("ballot names a book that is not in this round");
  if (method === "ranked" && ids.length !== candidates.length) throw new Error("rank every book in the round");
  return ids;
}

/** Strip anything the client sent beyond the method's own key. */
export function normalizeBallot(method: VotingMethod, payload: unknown, candidates: string[]): BallotPayload {
  const ids = validateBallot(method, payload, candidates);
  if (method === "approval") return { approved: ids };
  if (method === "ranked") return { ranking: ids };
  const points = (payload as { points: Record<string, number> }).points;
  return { points: Object.fromEntries(ids.filter((id) => points[id]! > 0).map((id) => [id, points[id]!])) };
}
