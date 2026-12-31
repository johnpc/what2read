import { Link } from "react-router";
import { RequireName } from "@/components/RequireName";
import { Shelf } from "@/features/books/Shelf";
import { RoundList } from "@/features/rounds/RoundList";
import { useRounds } from "@/features/rounds/useRounds";
import { LoadState } from "@/components/LoadState";

export function HomePage() {
  return (
    <RequireName>
      <div className="flex flex-col gap-10">
        <OpenRounds />
        <Shelf />
      </div>
    </RequireName>
  );
}

function OpenRounds() {
  const { open, isLoading, isError, refetch } = useRounds();
  return (
    <section>
      <div className="mb-3 flex items-center justify-between">
        <h2 className="text-xl font-bold">Voting now</h2>
        <Link to="/rounds/new" className="btn-ghost">
          Start a round
        </Link>
      </div>
      <LoadState isLoading={isLoading} isError={isError} onRetry={() => void refetch()}>
        <RoundList rounds={open} emptyText="No vote running. Start a round when the shelf has a couple of books." />
      </LoadState>
    </section>
  );
}
