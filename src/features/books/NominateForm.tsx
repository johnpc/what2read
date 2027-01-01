import type { BookDetail } from "@shared/types";
import { formatDuration, formatRating } from "@shared/format";
import { useNominateForm } from "./useNominateForm";
import { ReplaceSheet } from "./ReplaceSheet";

type Props = { detail: BookDetail | null; onBack: () => void };

export function NominateForm({ detail, onBack }: Props) {
  const f = useNominateForm(detail);
  const length = formatDuration(detail?.audioSeconds);
  return (
    <form
      className="card flex flex-col gap-4 p-5"
      // Enter defaults to the safe choice: the suggestion bin, never a silent swap of your nomination.
      onSubmit={(e) => {
        e.preventDefault();
        void f.submit("bin");
      }}
    >
      {detail && (
        <div className="flex gap-4">
          {detail.coverUrl && <img src={detail.coverUrl} alt="" className="w-28 rounded-xl bg-panel-2 object-cover" />}
          <div className="flex flex-col gap-1.5 text-sm text-muted">
            <span>From Hardcover{detail.releaseYear ? ` · ${detail.releaseYear}` : ""}</span>
            <div className="flex flex-wrap gap-1.5">
              {length ? (
                <span className="chip border-accent/40 text-accent">🎧 {length}</span>
              ) : detail.hasAudiobook ? (
                <span className="chip">🎧 audiobook, length unknown</span>
              ) : (
                <span className="chip">no audiobook listed</span>
              )}
              {detail.pages && <span className="chip">{detail.pages} pages</span>}
              {formatRating(detail.rating, detail.ratingsCount) && (
                <span className="chip">{formatRating(detail.rating, detail.ratingsCount)}</span>
              )}
            </div>
            {detail.narrators.length > 0 && <span>Read by {detail.narrators.join(", ")}</span>}
            {detail.genres.length > 0 && <span>{detail.genres.join(" · ")}</span>}
          </div>
        </div>
      )}
      {!detail && <p className="text-sm text-muted">Manual entry</p>}
      <label className="flex flex-col gap-1 text-sm">
        Title
        <input className="input" value={f.draft.title} onChange={(e) => f.patch({ title: e.target.value })} required />
      </label>
      <label className="flex flex-col gap-1 text-sm">
        Author(s)
        <input
          className="input"
          value={f.draft.authors}
          onChange={(e) => f.patch({ authors: e.target.value })}
          placeholder="Comma-separated"
        />
      </label>
      <label className="flex flex-col gap-1 text-sm">
        Description
        <textarea
          className="input min-h-24"
          value={f.draft.description}
          onChange={(e) => f.patch({ description: e.target.value })}
        />
      </label>
      <label className="flex flex-col gap-1 text-sm">
        Why this one? (optional)
        <input
          className="input"
          value={f.draft.note}
          onChange={(e) => f.patch({ note: e.target.value })}
          placeholder="Pitch it in a sentence"
        />
      </label>
      {f.error && <p className="text-sm text-danger">{f.error}</p>}
      <p className="text-xs text-muted">
        {f.mine
          ? `You already have “${f.mine.title}” lined up; lining this one up instead sends that one to the suggestion bin.`
          : "One nomination each per vote. Not sure yet? Drop it in the suggestion bin for everyone to consider."}
      </p>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <button type="button" className="btn-ghost" onClick={onBack}>
          ← Back
        </button>
        <div className="flex gap-2">
          <button type="submit" className="btn-ghost" disabled={f.isPending}>
            Add to the suggestion bin
          </button>
          <button type="button" className="btn-primary" disabled={f.isPending} onClick={() => void f.submit("vote")}>
            {f.isPending ? "Adding…" : f.mine ? "Line up for the vote (swap)" : "Line up for the vote"}
          </button>
        </div>
      </div>
      {f.confirming && f.mine && (
        <ReplaceSheet
          current={f.mine}
          next={{ title: f.draft.title.trim(), coverUrl: detail?.coverUrl ?? null, authors: [] }}
          onCancel={f.cancelSwap}
          onConfirm={() => void f.confirmSwap()}
        />
      )}
    </form>
  );
}
