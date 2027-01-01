import { METHODS } from "@shared/ballot";
import { useNewRoundForm } from "./useNewRoundForm";
import { BookCard } from "@/features/books/BookCard";
import { LoadState } from "@/components/LoadState";

export function NewRoundForm() {
  const f = useNewRoundForm();
  return (
    <form
      className="flex flex-col gap-6"
      onSubmit={(e) => {
        e.preventDefault();
        void f.submit();
      }}
    >
      <div className="card flex flex-col gap-4 p-5">
        <label className="flex flex-col gap-1 text-sm">
          Round name
          <input className="input" value={f.title} onChange={(e) => f.setTitle(e.target.value)} required />
        </label>
        <fieldset className="flex flex-col gap-2">
          <legend className="mb-1 text-sm">How do we decide?</legend>
          <div className="grid gap-2 sm:grid-cols-3">
            {METHODS.map((m) => (
              <label
                key={m.id}
                className={`cursor-pointer rounded-xl border p-3 ${f.method === m.id ? "border-accent bg-accent/10" : "border-line bg-panel-2"}`}
              >
                <input
                  type="radio"
                  name="method"
                  className="sr-only"
                  checked={f.method === m.id}
                  onChange={() => f.setMethod(m.id)}
                />
                <span className="block font-semibold">{m.name}</span>
                <span className="block text-xs text-muted">{m.blurb}</span>
              </label>
            ))}
          </div>
        </fieldset>
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" checked={f.secret} onChange={(e) => f.setSecret(e.target.checked)} />
          Secret ballot (hide everyone&apos;s choices until the round closes)
        </label>
        <label className="flex flex-col gap-1 text-sm">
          Deadline (optional)
          <input
            type="datetime-local"
            className="input max-w-64"
            value={f.closesAt}
            onChange={(e) => f.setClosesAt(e.target.value)}
            aria-label="Deadline"
          />
          <span className="text-xs text-muted">
            {f.deadlineInPast ? (
              <span className="text-danger">That&apos;s in the past.</span>
            ) : (
              "When it passes, the round closes itself to the leader (ties go to the tally's first)."
            )}
          </span>
        </label>
      </div>

      <section>
        <h2 className="mb-2 text-lg font-semibold">
          Nominations in this round <span className="text-muted">({f.selected.size} picked)</span>
        </h2>
        <LoadState
          isLoading={f.isLoading}
          isError={f.isError}
          onRetry={() => void f.refetch()}
          isEmpty={f.shelf.length < 2}
          emptyTitle="Need at least two nominations"
          emptyHint="Only books lined up for the vote (one per person) can be in a round. Suggestions in the bin don't count until someone lines them up."
        >
          <div className="grid gap-3 sm:grid-cols-2">
            {f.shelf.map((b) => (
              <BookCard
                key={b.id}
                book={b}
                compact
                showWho
                selected={f.selected.has(b.id)}
                onClick={() => f.toggle(b.id)}
              />
            ))}
          </div>
        </LoadState>
      </section>

      {f.error && <p className="text-sm text-danger">{f.error}</p>}
      <button type="submit" className="btn-primary self-end" disabled={!f.canSubmit}>
        Open voting
      </button>
    </form>
  );
}
