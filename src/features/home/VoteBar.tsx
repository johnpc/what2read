import { Link, useLocation } from "react-router";
import { useQuery } from "@tanstack/react-query";
import { useRounds } from "@/features/rounds/useRounds";
import { fetchRoundDetail, roundKey } from "@/features/rounds/roundsApi";
import { useName } from "@/features/access/useName";
import { METHODS } from "@shared/ballot";

/** Follows you on every page while a vote is open and you haven't voted. */
export function VoteBar() {
  const { me } = useName();
  const { open } = useRounds();
  const round = open[0];
  const path = useLocation().pathname;
  const detail = useQuery({
    queryKey: [...roundKey(round?.id ?? "none"), me ?? ""],
    queryFn: () => fetchRoundDetail(me!, round!.id),
    enabled: !!round && !!me,
    refetchInterval: 30_000,
  });
  if (!me || !round || !detail.data) return null;
  if (path === `/rounds/${round.id}`) return null;
  if (detail.data.voters.some((v) => v.voter === me)) return null;
  const method = METHODS.find((m) => m.id === round.method)?.name ?? round.method;
  return (
    <div className="fixed inset-x-0 bottom-16 z-40 flex justify-center px-4 sm:bottom-4" data-testid="vote-bar">
      <Link
        to={`/rounds/${round.id}`}
        className="card flex w-full max-w-xl items-center justify-between gap-3 border-accent/50 bg-panel px-4 py-3 shadow-lg hover:border-accent"
      >
        <span className="text-sm">
          <strong className="text-accent">Vote now</strong> · {round.title} · {round.bookIds.length} books · {method}
        </span>
        <span className="btn-primary px-3 py-1 text-xs">Vote</span>
      </Link>
    </div>
  );
}
