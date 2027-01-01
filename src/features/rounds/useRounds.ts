import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  castBallot,
  closeRound,
  createRound,
  deleteRound,
  fetchRoundDetail,
  fetchRounds,
  roundKey,
  ROUNDS_KEY,
} from "./roundsApi";
import { BOOKS_KEY } from "@/features/books/booksApi";
import { useIdentity } from "@/features/access/useName";
import type { Ballot, BallotPayload, Round, RoundDetail, VotingMethod } from "@shared/types";

export function useRounds() {
  const query = useQuery({ queryKey: ROUNDS_KEY, queryFn: fetchRounds, refetchInterval: 60_000 });
  const rounds = query.data ?? [];
  return {
    rounds,
    open: rounds.filter((r) => r.status === "open"),
    closed: rounds.filter((r) => r.status === "closed"),
    isLoading: query.isPending,
    isError: query.isError,
    refetch: query.refetch,
  };
}

export function useRoundDetail(roundId: string) {
  const { me } = useIdentity();
  return useQuery({
    queryKey: [...roundKey(roundId), me],
    queryFn: () => fetchRoundDetail(me, roundId),
    refetchInterval: 30_000,
  });
}

export function useCreateRound() {
  const { me } = useIdentity();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: {
      title: string;
      method: VotingMethod;
      secret: boolean;
      bookIds: string[];
      closesAt?: string | null;
    }) => createRound(me, input),
    onSuccess: () => qc.invalidateQueries({ queryKey: ROUNDS_KEY }),
  });
}

/** Optimistic: my ballot in the round detail cache updates at press time. */
export function useSaveBallot(roundId: string) {
  const { me } = useIdentity();
  const qc = useQueryClient();
  const key = [...roundKey(roundId), me];
  return useMutation({
    mutationFn: (payload: BallotPayload) => castBallot(me, roundId, payload),
    onMutate: async (payload) => {
      await qc.cancelQueries({ queryKey: key });
      const prev = qc.getQueryData<RoundDetail>(key);
      if (prev) qc.setQueryData<RoundDetail>(key, applyBallot(prev, me, payload));
      return { prev };
    },
    onError: (_e, _v, ctx) => {
      if (ctx?.prev) qc.setQueryData(key, ctx.prev);
    },
    // Refetch once the write settles: a success cancels any poll that started before it and would
    // be stale; a failure's rollback may itself be stale (e.g. the round closed under us).
    onSettled: () => qc.invalidateQueries({ queryKey: key }),
  });
}

export function applyBallot(detail: RoundDetail, voter: string, payload: BallotPayload): RoundDetail {
  const now = new Date().toISOString();
  const existing = detail.ballots.find((b) => b.voter === voter);
  const ballot: Ballot = existing
    ? { ...existing, payload, updatedAt: now }
    : { roundId: detail.round.id, voter, payload, createdAt: now, updatedAt: now };
  const ballots = existing ? detail.ballots.map((b) => (b.voter === voter ? ballot : b)) : [...detail.ballots, ballot];
  const voters = detail.voters.some((v) => v.voter === voter)
    ? detail.voters.map((v) => (v.voter === voter ? { ...v, updatedAt: now } : v))
    : [...detail.voters, { voter, updatedAt: now }];
  return { ...detail, ballots, voters };
}

export function useCloseRound(roundId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (winnerBookId: string) => closeRound(roundId, winnerBookId),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: roundKey(roundId) });
      void qc.invalidateQueries({ queryKey: ROUNDS_KEY });
      void qc.invalidateQueries({ queryKey: BOOKS_KEY });
    },
  });
}

export function useDeleteRound() {
  const { me } = useIdentity();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (roundId: string) => deleteRound(me, roundId),
    onMutate: async (roundId) => {
      await qc.cancelQueries({ queryKey: ROUNDS_KEY });
      const prev = qc.getQueryData<Round[]>(ROUNDS_KEY);
      qc.setQueryData<Round[]>(ROUNDS_KEY, (list) => (list ?? []).filter((r) => r.id !== roundId));
      return { prev };
    },
    onError: (_e, _v, ctx) => {
      if (ctx?.prev) qc.setQueryData(ROUNDS_KEY, ctx.prev);
    },
    onSettled: () => qc.invalidateQueries({ queryKey: ROUNDS_KEY }),
  });
}
