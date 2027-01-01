import type { Voter } from "@shared/types";
import { Who } from "@/components/Avatar";

export function VoterList({ voters }: { voters: Voter[] }) {
  if (voters.length === 0) return <p className="text-xs text-muted">Nobody has voted yet.</p>;
  return (
    <ul className="flex flex-wrap gap-1.5" aria-label="Who has voted">
      {voters.map((v) => (
        <li key={v.voter} className="chip border-accent/50 text-accent" title="voted">
          ✓ <Who name={v.voter} className="ml-1" />
        </li>
      ))}
    </ul>
  );
}
