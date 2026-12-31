import { useState } from "react";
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
  const [stage, setStage] = useState<Stage>({ kind: "search" });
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
          <button className="self-start text-sm text-muted underline" onClick={() => setStage({ kind: "manual" })}>
            Not on Hardcover? Add it by hand
          </button>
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
