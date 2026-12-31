import { useSearchParams } from "react-router";
import { RequireName } from "@/components/RequireName";
import { LoadState } from "@/components/LoadState";
import { SECTION_INFO, SECTIONS, type Section } from "@shared/explore";
import { useExplore } from "@/features/explore/useExplore";
import { ExploreFiltersBar } from "@/features/explore/ExploreFilters";
import { HitCard } from "@/features/explore/HitCard";
import { toExploreFilters, type FilterForm } from "@/features/explore/filters";
import { readExploreUrl, writeExploreUrl } from "@/features/explore/urlState";
import { useBooks } from "@/features/books/useBooks";
import { useDebounced } from "@/lib/useDebounced";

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
  const { section, form } = readExploreUrl(params);
  const setSection = (s: Section): void => setParams(writeExploreUrl(s, form), { replace: true });
  const setForm = (f: FilterForm): void => setParams(writeExploreUrl(section, f), { replace: true });
  const filters = toExploreFilters(useDebounced(form, 400));
  const hits = useExplore(section, filters);
  const { books } = useBooks();
  const onShelf = new Set(books.filter((b) => b.pickedAt === null).map((b) => b.hardcoverId));

  return (
    <div className="flex flex-col gap-5">
      <div>
        <h1 className="text-3xl font-bold">Explore</h1>
        <p className="text-muted">
          Ideas from Hardcover for the next nomination. Filter by genre, audiobook length, pages, year.
        </p>
      </div>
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
        <h2 className="text-xl font-bold">{SECTION_INFO[section].title}</h2>
        <p className="mb-3 text-sm text-muted">{SECTION_INFO[section].blurb}</p>
        <LoadState
          isLoading={hits.isPending}
          isError={hits.isError}
          onRetry={() => void hits.refetch()}
          isEmpty={(hits.data ?? []).length === 0}
          emptyTitle="Nothing matches those filters"
          emptyHint="Loosen a filter or try another section."
        >
          <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {(hits.data ?? []).map((h) => (
              <HitCard key={h.hardcoverId} hit={h} onShelf={onShelf.has(h.hardcoverId)} />
            ))}
          </ul>
        </LoadState>
      </section>
    </div>
  );
}
