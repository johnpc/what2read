import { useState } from "react";
import { Link, useSearchParams } from "react-router";
import { RequireName } from "@/components/RequireName";
import { BookSearch } from "@/features/hardcover/BookSearch";
import { useBookDetail } from "@/features/hardcover/useHardcover";
import { NominateForm } from "@/features/books/NominateForm";
import { useBooks } from "@/features/books/useBooks";

export function NominatePage() {
  return (
    <RequireName>
      <Nominate />
    </RequireName>
  );
}

type Stage = { kind: "search" } | { kind: "hardcover"; id: number } | { kind: "manual" };

function Nominate() {
  const [params] = useSearchParams();
  const fromExplore = Number(params.get("hardcoverId"));
  const [stage, setStage] = useState<Stage>(() =>
    Number.isInteger(fromExplore) && fromExplore > 0 ? { kind: "hardcover", id: fromExplore } : { kind: "search" },
  );
  const { books } = useBooks();
  const taken = new Set(books.map((b) => b.hardcoverId).filter((id): id is number => id !== null));
  const hardcoverId = stage.kind === "hardcover" ? stage.id : null;
  const detail = useBookDetail(hardcoverId);

  return (
    <div className="mx-auto flex max-w-2xl flex-col gap-5">
      <div>
        <h1 className="text-3xl font-bold">Nominate a book</h1>
        <p className="text-muted">Search Hardcover and the card fills itself: cover, blurb, pages, audiobook length.</p>
      </div>
      {stage.kind === "search" && (
        <>
          <BookSearch onPick={(id) => setStage({ kind: "hardcover", id })} disabledIds={taken} />
          <div className="flex flex-wrap gap-4 text-sm">
            <Link to="/explore" className="text-muted underline">
              Need ideas? Explore trending, new, most read…
            </Link>
            <button className="text-muted underline" onClick={() => setStage({ kind: "manual" })}>
              Not on Hardcover? Add it by hand
            </button>
          </div>
        </>
      )}
      {stage.kind === "hardcover" && detail.isPending && <p className="text-muted">Pulling details from Hardcover…</p>}
      {stage.kind === "hardcover" && detail.isError && (
        <div className="card p-4">
          <p className="text-danger">{detail.error.message}</p>
          <button className="btn-ghost mt-3" onClick={() => setStage({ kind: "manual" })}>
            Add it by hand instead
          </button>
        </div>
      )}
      {stage.kind === "hardcover" && detail.data && (
        <NominateForm detail={detail.data} onBack={() => setStage({ kind: "search" })} />
      )}
      {stage.kind === "manual" && <NominateForm detail={null} onBack={() => setStage({ kind: "search" })} />}
    </div>
  );
}
