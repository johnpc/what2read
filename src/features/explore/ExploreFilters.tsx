import { GENRES } from "@shared/explore";
import type { FilterForm } from "./filters";
import { activeFilterCount, EMPTY_FILTERS } from "./filters";

type Props = { value: FilterForm; onChange: (next: FilterForm) => void };

export function ExploreFiltersBar({ value, onChange }: Props) {
  const set = (patch: Partial<FilterForm>): void => onChange({ ...value, ...patch });
  const active = activeFilterCount(value);
  return (
    <form className="card flex flex-col gap-3 p-4" onSubmit={(e) => e.preventDefault()} aria-label="Filters">
      <div className="grid gap-3 sm:grid-cols-3 lg:grid-cols-6">
        <label className="flex flex-col gap-1 text-xs text-muted">
          Genre
          <select className="input" value={value.genre} onChange={(e) => set({ genre: e.target.value })}>
            <option value="">Any</option>
            {GENRES.map((g) => (
              <option key={g} value={g}>
                {g}
              </option>
            ))}
          </select>
        </label>
        <label className="flex flex-col gap-1 text-xs text-muted">
          Audiobook ≥ hours
          <input
            className="input"
            type="number"
            min={0}
            step={0.5}
            value={value.minHours}
            onChange={(e) => set({ minHours: e.target.value })}
            placeholder="e.g. 6"
          />
        </label>
        <label className="flex flex-col gap-1 text-xs text-muted">
          Audiobook ≤ hours
          <input
            className="input"
            type="number"
            min={0}
            step={0.5}
            value={value.maxHours}
            onChange={(e) => set({ maxHours: e.target.value })}
            placeholder="e.g. 14"
          />
        </label>
        <label className="flex flex-col gap-1 text-xs text-muted">
          Pages ≥
          <input
            className="input"
            type="number"
            min={0}
            value={value.minPages}
            onChange={(e) => set({ minPages: e.target.value })}
          />
        </label>
        <label className="flex flex-col gap-1 text-xs text-muted">
          Pages ≤
          <input
            className="input"
            type="number"
            min={0}
            value={value.maxPages}
            onChange={(e) => set({ maxPages: e.target.value })}
          />
        </label>
        <label className="flex flex-col gap-1 text-xs text-muted">
          Published since
          <input
            className="input"
            type="number"
            min={0}
            value={value.yearFrom}
            onChange={(e) => set({ yearFrom: e.target.value })}
            placeholder="year"
          />
        </label>
      </div>
      <div className="flex items-center justify-between gap-3 text-sm">
        <label className="flex items-center gap-2">
          <input
            type="checkbox"
            checked={value.audiobookOnly}
            onChange={(e) => set({ audiobookOnly: e.target.checked })}
          />
          Has an audiobook
        </label>
        <button
          type="button"
          className="btn-ghost px-3 py-1 text-xs"
          disabled={active === 0}
          onClick={() => onChange(EMPTY_FILTERS)}
        >
          Clear filters{active ? ` (${active})` : ""}
        </button>
      </div>
    </form>
  );
}
