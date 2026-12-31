import { useState } from "react";
import { useBookSearch } from "./useHardcover";
import { formatAuthors, formatDuration, formatRating } from "@shared/format";
import { useDebounced } from "@/lib/useDebounced";

type Props = { onPick: (hardcoverId: number) => void; disabledIds: Set<number> };

export function BookSearch({ onPick, disabledIds }: Props) {
  const [term, setTerm] = useState("");
  const debounced = useDebounced(term, 350);
  const search = useBookSearch(debounced);

  return (
    <div className="flex flex-col gap-3">
      <input
        className="input text-lg"
        placeholder="Search Hardcover… title or author"
        value={term}
        onChange={(e) => setTerm(e.target.value)}
        autoFocus
        aria-label="Search books"
      />
      {search.isError && <p className="text-sm text-danger">{search.error.message}</p>}
      {search.isFetching && <p className="text-sm text-muted">Searching…</p>}
      {search.data && search.data.length === 0 && debounced.trim().length >= 2 && (
        <p className="text-sm text-muted">
          Nothing on Hardcover matches that. Try another spelling, or add it by hand.
        </p>
      )}
      <ul className="flex flex-col divide-y divide-line overflow-hidden rounded-xl border border-line">
        {(search.data ?? []).map((hit) => {
          const taken = disabledIds.has(hit.hardcoverId);
          const length = formatDuration(hit.audioSeconds);
          return (
            <li key={hit.hardcoverId}>
              <button
                className="flex w-full items-center gap-3 p-2 text-left hover:bg-panel-2 disabled:opacity-50"
                disabled={taken}
                onClick={() => onPick(hit.hardcoverId)}
              >
                {hit.coverUrl ? (
                  <img
                    src={hit.coverUrl}
                    alt=""
                    width={40}
                    height={60}
                    className="h-[60px] w-10 rounded object-cover"
                  />
                ) : (
                  <div className="h-[60px] w-10 rounded bg-panel-2" />
                )}
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-medium">{hit.title}</span>
                  <span className="block truncate text-xs text-muted">
                    {formatAuthors(hit.authors)}
                    {hit.releaseYear ? ` · ${hit.releaseYear}` : ""}
                    {hit.pages ? ` · ${hit.pages} pp` : ""}
                    {formatRating(hit.rating, hit.ratingsCount) ? ` · ${formatRating(hit.rating, null)}` : ""}
                  </span>
                </span>
                <span className="shrink-0 text-right text-xs text-muted">
                  {taken ? (
                    "on the shelf"
                  ) : length ? (
                    <span className="text-accent">🎧 {length}</span>
                  ) : hit.hasAudiobook ? (
                    "🎧"
                  ) : (
                    ""
                  )}
                </span>
              </button>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
