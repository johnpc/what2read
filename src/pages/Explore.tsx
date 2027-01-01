import { useState } from "react";
import { Link, useSearchParams } from "react-router";
import { RequireName } from "@/components/RequireName";
import { LoadState } from "@/components/LoadState";
import { SECTION_INFO, SECTIONS, type Section } from "@shared/explore";
import { useExplore } from "@/features/explore/useExplore";
import { ExploreFiltersBar } from "@/features/explore/ExploreFilters";
import { HitCard } from "@/features/explore/HitCard";
import { toExploreFilters, type FilterForm } from "@/features/explore/filters";
import { readExploreUrl, writeExploreUrl } from "@/features/explore/urlState";
import { useBooks } from "@/features/books/useBooks";
import { useAddFromHardcover } from "@/features/explore/useAddFromHardcover";
import { ReplaceSheet } from "@/features/books/ReplaceSheet";
import type { SearchHit } from "@shared/types";
import { useDebounced } from "@/lib/useDebounced";
import { useBookSearch } from "@/features/hardcover/useHardcover";
import { matchesFilters } from "@shared/explore";

export function ExplorePage() {
  return (
    <RequireName>
      <Explore />
    </RequireName>
  );
}

function Explore() {
  // Section and filters live in the URL: Back from a nomination (or a shared link) restores them.
  const [params, setParams] = useSearchParams();
  const { section, form, q } = readExploreUrl(params);
  const setSection = (s: Section): void => setParams(writeExploreUrl(s, form, q), { replace: true });
  const setForm = (f: FilterForm): void => setParams(writeExploreUrl(section, f, q), { replace: true });
  const setQ = (next: string): void => setParams(writeExploreUrl(section, form, next), { replace: true });
  const filters = toExploreFilters(useDebounced(form, 400));
  const debouncedQ = useDebounced(q, 350).trim();
  const searching = debouncedQ.length >= 2;
  const sectionHits = useExplore(section, filters);
  const search = useBookSearch(searching ? debouncedQ : "");
  // Search results get the same filters, applied here (the search op doesn't take them).
  const hits = searching ? { ...search, data: search.data?.filter((h) => matchesFilters(h, filters)) } : sectionHits;
  const { books, mine } = useBooks();
  const shelfByHardcover = new Map(books.filter((b) => b.hardcoverId !== null).map((b) => [b.hardcoverId!, b]));
  const { add, busyId } = useAddFromHardcover();
  const [pendingSwap, setPendingSwap] = useState<SearchHit | null>(null);
  const nominateHit = (hit: SearchHit): void => {
    if (mine) setPendingSwap(hit);
    else void add(hit, "vote");
  };

  return (
    <div className="flex flex-col gap-5">
      <div>
        <h1 className="text-3xl font-bold">Explore</h1>
        <p className="text-muted">
          Ideas from Hardcover for the next nomination. Filter by genre, audiobook length, pages, year.
        </p>
      </div>
      <input
        className="input text-lg"
        placeholder="Search Hardcover… title or author (or browse the sections below)"
        value={q}
        onChange={(e) => setQ(e.target.value)}
        aria-label="Search books"
      />
      <ExploreFiltersBar value={form} onChange={setForm} />
      <nav className="flex flex-wrap gap-2" aria-label="Sections">
        {SECTIONS.map((s) => (
          <button
            key={s}
            type="button"
            className={`rounded-xl border px-3 py-1.5 text-sm ${section === s ? "border-accent bg-accent/10 text-fg" : "border-line bg-panel-2 text-muted hover:text-fg"}`}
            aria-pressed={section === s}
            onClick={() => setSection(s)}
          >
            {SECTION_INFO[s].title}
          </button>
        ))}
      </nav>
      <section>
        <h2 className="text-xl font-bold">{searching ? `Search: “${debouncedQ}”` : SECTION_INFO[section].title}</h2>
        <p className="mb-3 text-sm text-muted">
          {searching ? "Hardcover search results, with your filters applied." : SECTION_INFO[section].blurb}
        </p>
        <LoadState
          isLoading={hits.isPending}
          isError={hits.isError}
          onRetry={() => void hits.refetch()}
          isEmpty={(hits.data ?? []).length === 0}
          emptyTitle={searching ? "No results match" : "Nothing matches those filters"}
          emptyHint={
            searching ? "Try another spelling, or loosen a filter." : "Loosen a filter or try another section."
          }
        >
          <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {(hits.data ?? []).map((h) => (
              <HitCard
                key={h.hardcoverId}
                hit={h}
                onShelf={shelfByHardcover.get(h.hardcoverId) ?? null}
                busy={busyId === h.hardcoverId}
                onSuggest={() => void add(h, "bin")}
                onNominate={() => nominateHit(h)}
              />
            ))}
          </ul>
        </LoadState>
      </section>
      <p className="text-sm text-muted">
        Not on Hardcover?{" "}
        <Link to="/nominate" className="underline hover:text-fg">
          Add it by hand
        </Link>
        . A pitch can be added to any book you put on the shelf.
      </p>
      {pendingSwap && mine && (
        <ReplaceSheet
          current={mine}
          next={{ title: pendingSwap.title, coverUrl: pendingSwap.coverUrl, authors: pendingSwap.authors }}
          onCancel={() => setPendingSwap(null)}
          onConfirm={() => {
            void add(pendingSwap, "vote");
            setPendingSwap(null);
          }}
        />
      )}
    </div>
  );
}
