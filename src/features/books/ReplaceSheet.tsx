import type { Book } from "@shared/types";

type Props = {
  current: Book;
  next: { title: string; coverUrl: string | null; authors: string[] };
  onConfirm: () => void;
  onCancel: () => void;
};

function Cover({ url, title }: { url: string | null; title: string }) {
  return url ? (
    <img src={url} alt="" className="h-36 w-24 rounded-lg bg-panel-2 object-cover shadow" />
  ) : (
    <div className="flex h-36 w-24 items-center justify-center rounded-lg bg-panel-2 p-2 text-center text-xs text-muted">
      {title}
    </div>
  );
}

/** "Replace your nomination?" as an inline sheet showing both covers, instead of window.confirm. */
export function ReplaceSheet({ current, next, onConfirm, onCancel }: Props) {
  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="replace-title"
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 p-4 sm:items-center"
      onClick={onCancel}
    >
      <div className="card w-full max-w-md p-5" onClick={(e) => e.stopPropagation()}>
        <h2 id="replace-title" className="text-lg font-semibold">
          Swap your nomination?
        </h2>
        <p className="mt-1 text-sm text-muted">One nomination each. The one you swap out goes back to suggestions.</p>
        <div className="mt-4 flex items-center justify-center gap-4">
          <div className="flex flex-col items-center gap-1 text-center">
            <Cover url={current.coverUrl} title={current.title} />
            <span className="max-w-28 truncate text-xs text-muted">{current.title}</span>
            <span className="text-[10px] uppercase tracking-wide text-muted">to suggestions</span>
          </div>
          <span className="text-2xl text-muted">→</span>
          <div className="flex flex-col items-center gap-1 text-center">
            <Cover url={next.coverUrl} title={next.title} />
            <span className="max-w-28 truncate text-xs">{next.title}</span>
            <span className="text-[10px] uppercase tracking-wide text-accent">your nomination</span>
          </div>
        </div>
        <div className="mt-5 flex justify-end gap-2">
          <button type="button" className="btn-ghost" onClick={onCancel}>
            Keep “{current.title.length > 24 ? `${current.title.slice(0, 24)}…` : current.title}”
          </button>
          <button type="button" className="btn-primary" onClick={onConfirm} autoFocus>
            Swap
          </button>
        </div>
      </div>
    </div>
  );
}
