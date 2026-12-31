// Explore: curated Hardcover sections plus filters. Pure helpers (the Lambda fetches).
import type { SearchHit } from "./types";
import { bestAudioEdition, namesByRole, AUTHOR } from "./hardcover";

export const SECTIONS = ["trending", "new", "hot", "mostRead", "mostRated", "topRated"] as const;
export type Section = (typeof SECTIONS)[number];

export const SECTION_INFO: Record<Section, { title: string; blurb: string }> = {
  trending: { title: "Trending now", blurb: "What Hardcover readers are picking up this month." },
  new: { title: "New releases", blurb: "Out in the last three months, most shelved first." },
  hot: {
    title: "Hot this year",
    blurb: "This year's releases with the most readers (the closest thing to a bestseller list).",
  },
  mostRead: { title: "Most read", blurb: "The books the most Hardcover users have finished." },
  mostRated: { title: "Most rated", blurb: "The most votes on Hardcover, love or hate." },
  topRated: { title: "Highest rated", blurb: "Best average rating among books with 5,000+ ratings." },
};

/** Genres offered as a filter (Hardcover's cached_tags Genre names). */
export const GENRES = [
  "Fiction",
  "Nonfiction",
  "Science Fiction",
  "Fantasy",
  "Mystery",
  "Thriller",
  "Romance",
  "Horror",
  "Historical Fiction",
  "Literary Fiction",
  "Biography",
  "Memoir",
  "History",
  "Science",
  "Self Help",
  "Young Adult",
  "Classics",
  "Humor",
] as const;

export type ExploreFilters = {
  genre?: string | null;
  minHours?: number | null;
  maxHours?: number | null;
  minPages?: number | null;
  maxPages?: number | null;
  yearFrom?: number | null;
  audiobookOnly?: boolean | null;
};

export const isSection = (v: unknown): v is Section => SECTIONS.includes(v as Section);

const iso = (d: Date): string => d.toISOString().slice(0, 10);

/**
 * The Hasura `where` for a section + filters. Audiobook length filters go through the editions
 * relation (reading format 2 = audio). Exported so the query shape is unit-tested.
 */
export function buildWhere(section: Section, f: ExploreFilters, now = new Date()): Record<string, unknown> {
  const where: Record<string, unknown> = {};
  const and: Record<string, unknown>[] = [];
  if (section === "new") {
    const from = new Date(now);
    from.setDate(from.getDate() - 92);
    and.push({ release_date: { _gte: iso(from), _lte: iso(now) } }, { users_count: { _gte: 25 } });
  } else if (section === "hot") {
    and.push({ release_year: { _eq: now.getFullYear() } }, { users_count: { _gte: 25 } });
  } else if (section === "mostRead") {
    and.push({ users_read_count: { _gt: 0 } });
  } else if (section === "mostRated") {
    and.push({ ratings_count: { _gt: 0 } });
  } else if (section === "topRated") {
    and.push({ ratings_count: { _gte: 5000 } });
  }
  if (f.genre) and.push({ cached_tags: { _contains: { Genre: [{ tag: f.genre }] } } });
  if (f.minPages) and.push({ pages: { _gte: f.minPages } });
  if (f.maxPages) and.push({ pages: { _lte: f.maxPages } });
  if (f.yearFrom) and.push({ release_year: { _gte: f.yearFrom } });
  const audio: Record<string, unknown> = {};
  if (f.minHours) audio._gte = Math.round(f.minHours * 3600);
  if (f.maxHours) audio._lte = Math.round(f.maxHours * 3600);
  if (f.audiobookOnly || Object.keys(audio).length) {
    and.push({
      editions: {
        reading_format_id: { _eq: 2 },
        audio_seconds: Object.keys(audio).length ? audio : { _is_null: false },
      },
    });
  }
  if (and.length) where._and = and;
  return where;
}

export function orderBy(section: Section): Record<string, "desc" | "asc"> {
  if (section === "mostRead") return { users_read_count: "desc" };
  if (section === "mostRated") return { ratings_count: "desc" };
  if (section === "topRated") return { rating: "desc" };
  return { users_count: "desc" };
}

/** A `books` row (with image, contributions, cached_tags, audio editions) → SearchHit. */
export function hitFromBookRow(row: unknown): SearchHit | null {
  if (!row || typeof row !== "object") return null;
  const b = row as Record<string, unknown>;
  const id = typeof b.id === "number" ? b.id : Number(b.id);
  const title = typeof b.title === "string" ? b.title.trim() : "";
  if (!Number.isInteger(id) || !title) return null;
  const image = b.image as { url?: unknown } | null | undefined;
  const tags = (b.cached_tags as Record<string, { tag?: unknown }[]> | null | undefined)?.Genre;
  const genres = Array.isArray(tags) ? tags.map((t) => (typeof t?.tag === "string" ? t.tag : "")).filter(Boolean) : [];
  const audio = bestAudioEdition(b.editions);
  const num = (v: unknown): number | null => (typeof v === "number" && Number.isFinite(v) ? v : null);
  return {
    hardcoverId: id,
    title,
    authors: namesByRole(b.contributions, AUTHOR),
    coverUrl: typeof image?.url === "string" ? image.url : null,
    releaseYear: num(b.release_year),
    pages: num(b.pages),
    rating: num(b.rating),
    ratingsCount: num(b.ratings_count),
    hasAudiobook: audio !== null || (Array.isArray(b.editions) && b.editions.length > 0),
    audioSeconds: audio?.audioSeconds ?? null,
    genres: genres.slice(0, 4),
  };
}

/** Apply the filters Hardcover can't (e.g. audio length when we only fetched ids): client-side safety net. */
export function matchesFilters(hit: SearchHit, f: ExploreFilters): boolean {
  if (f.genre && !hit.genres.some((g) => g.toLowerCase() === f.genre!.toLowerCase())) return false;
  if (f.minPages && (hit.pages ?? 0) < f.minPages) return false;
  if (f.maxPages && (hit.pages ?? Infinity) > f.maxPages) return false;
  if (f.yearFrom && (hit.releaseYear ?? 0) < f.yearFrom) return false;
  if (f.audiobookOnly && !hit.hasAudiobook) return false;
  if (f.minHours && (hit.audioSeconds ?? 0) < f.minHours * 3600) return false;
  if (f.maxHours && (hit.audioSeconds ?? Infinity) > f.maxHours * 3600) return false;
  return true;
}
