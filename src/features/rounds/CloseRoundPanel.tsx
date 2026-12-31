import { useState } from "react";
import { useCloseRound, useDeleteRound } from "./useRounds";
import { useNavigate } from "react-router";
import type { Book } from "@shared/types";

type CloseProps = {
  roundId: string;
  winners: string[];
  bookIds: string[];
  booksById: Map<string, Book>;
  voterCount: number;
  canDelete: boolean;
};

export function CloseRoundPanel({ roundId, winners, bookIds, booksById, voterCount, canDelete }: CloseProps) {
  const close = useCloseRound(roundId);
  const del = useDeleteRound();
  const navigate = useNavigate();
  const [pick, setPick] = useState<string>("");
  const chosen = pick || winners[0] || "";
  const tie = winners.length > 1;
  return (
    <section className="card flex flex-col gap-3 p-5">
      <h2 className="text-lg font-semibold">Close the round</h2>
      <p className="text-sm text-muted">
        {voterCount} {voterCount === 1 ? "person has" : "of you have"} voted. Closing locks ballots, reveals them, and
        takes the winner off the shelf.
        {tie && <span className="text-warn"> It&apos;s a tie: pick the winner.</span>}
      </p>
      <div className="flex flex-wrap items-center gap-2">
        <select className="input max-w-xs" value={chosen} onChange={(e) => setPick(e.target.value)} aria-label="Winner">
          <option value="" disabled>
            Winner…
          </option>
          {bookIds.map((id) => (
            <option key={id} value={id}>
              {booksById.get(id)?.title ?? "?"}
              {winners.includes(id) ? " (leading)" : ""}
            </option>
          ))}
        </select>
        <button className="btn-primary" disabled={!chosen || close.isPending} onClick={() => close.mutate(chosen)}>
          Close &amp; read
        </button>
        {canDelete && (
          <button
            className="btn-danger ml-auto"
            disabled={del.isPending}
            onClick={() => {
              if (confirm("Delete this round and its ballots?"))
                del.mutate(roundId, { onSuccess: () => void navigate("/") });
            }}
          >
            Delete round
          </button>
        )}
      </div>
      {close.error && <p className="text-sm text-danger">{close.error.message}</p>}
    </section>
  );
}
