import { backend, fromJson, toJson, unwrap } from "@/lib/backend";
import type { BallotPayload, Round, RoundDetail, VotingMethod } from "@shared/types";

export const ROUNDS_KEY = ["rounds"] as const;
export const roundKey = (id: string) => ["rounds", id] as const;

export async function fetchRounds(): Promise<Round[]> {
  return unwrap(await backend.queries.listRounds()).map((r) => r as Round);
}

export async function fetchRoundDetail(me: string, roundId: string): Promise<RoundDetail> {
  const raw = unwrap(await backend.queries.roundDetail({ me, roundId })) as unknown as RoundDetail;
  return { ...raw, ballots: raw.ballots.map((b) => ({ ...b, payload: fromJson<BallotPayload>(b.payload) })) };
}

export async function createRound(
  me: string,
  input: { title: string; method: VotingMethod; secret: boolean; bookIds: string[]; closesAt?: string | null },
): Promise<string> {
  const { closesAt, ...rest } = input;
  return unwrap(await backend.mutations.createRound({ me, ...rest, closesAt: closesAt ?? undefined }));
}

export async function castBallot(me: string, roundId: string, payload: BallotPayload): Promise<void> {
  unwrap(await backend.mutations.castBallot({ me, roundId, payload: toJson(payload) }));
}

export async function closeRound(roundId: string, winnerBookId: string): Promise<void> {
  unwrap(await backend.mutations.closeRound({ roundId, winnerBookId }));
}

export async function deleteRound(me: string, roundId: string): Promise<void> {
  unwrap(await backend.mutations.deleteRound({ me, roundId }));
}
