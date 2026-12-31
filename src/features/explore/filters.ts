import type { ExploreFilters } from "@shared/explore";

/** The filter form's state: strings from inputs, turned into the query's numbers. */
export type FilterForm = {
  genre: string;
  minHours: string;
  maxHours: string;
  minPages: string;
  maxPages: string;
  yearFrom: string;
  audiobookOnly: boolean;
};

export const EMPTY_FILTERS: FilterForm = {
  genre: "",
  minHours: "",
  maxHours: "",
  minPages: "",
  maxPages: "",
  yearFrom: "",
  audiobookOnly: false,
};

const num = (s: string): number | null => {
  const n = Number(s);
  return s.trim() !== "" && Number.isFinite(n) && n > 0 ? n : null;
};

export function toExploreFilters(f: FilterForm): ExploreFilters {
  return {
    genre: f.genre || null,
    minHours: num(f.minHours),
    maxHours: num(f.maxHours),
    minPages: num(f.minPages),
    maxPages: num(f.maxPages),
    yearFrom: num(f.yearFrom),
    audiobookOnly: f.audiobookOnly || null,
  };
}

export const activeFilterCount = (f: FilterForm): number =>
  Object.values(toExploreFilters(f)).filter((v) => v !== null && v !== false).length;
