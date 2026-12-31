// Pure helpers that turn Hardcover GraphQL responses into the app's shapes. The Lambda in
// amplify/functions/hardcover does the fetching; these are unit-tested without the network.
import type { BookDetail, SearchHit } from "./types";

const num = (v: unknown): number | null => (typeof v === "number" && Number.isFinite(v) ? v : null);
const int = (v: unknown): number | null => {
  const n = typeof v === "string" ? Number(v) : v;
  return typeof n === "number" && Number.isInteger(n) ? n : null;
};
const str = (v: unknown): string | null => (typeof v === "string" && v.trim().length > 0 ? v.trim() : null);
const strs = (v: unknown): string[] => (Array.isArray(v) ? v.map(str).filter((s): s is string => s !== null) : []);

/** Summaries, workbooks and the like: never what a book club means. */
const DERIVATIVE =
  /\b(summary|summaries|analysis|study guide|workbook|companion|trivia|quiz|key takeaways|conversation starters|sidekick)\b/i;

type Contribution = { author?: { name?: unknown } | null; contribution?: unknown } | null;

/** Names with a given role ("Author" or blank counts as author). */
export function namesByRole(list: unknown, role: RegExp): string[] {
  if (!Array.isArray(list)) return [];
  const out: string[] = [];
  for (const c of list as Contribution[]) {
    const name = str(c?.author?.name);
    const what = typeof c?.contribution === "string" ? c.contribution : "Author";
    if (name && role.test(what) && !out.includes(name)) out.push(name);
  }
  return out;
}
export const AUTHOR = /^author$|^$/i;
export const NARRATOR = /narrator|reader/i;

type Edition = { audio_seconds?: unknown; users_count?: unknown; contributions?: unknown };

/** The most popular audio edition that states a length, or null. */
export function bestAudioEdition(editions: unknown): { audioSeconds: number; narrators: string[] } | null {
  if (!Array.isArray(editions)) return null;
  const withLength = (editions as Edition[])
    .map((e) => ({ seconds: int(e?.audio_seconds), users: int(e?.users_count) ?? 0, contributions: e?.contributions }))
    .filter((e): e is { seconds: number; users: number; contributions: unknown } => e.seconds !== null && e.seconds > 0)
    .sort((a, b) => b.users - a.users);
  const best = withLength[0];
  return best ? { audioSeconds: best.seconds, narrators: namesByRole(best.contributions, NARRATOR) } : null;
}

/** `search(...).results` is a Typesense page: hits[].document. Accepts the JSON string or object. */
export function parseSearchDocuments(results: unknown): Record<string, unknown>[] {
  const parsed = typeof results === "string" ? safeParse(results) : results;
  const hits = (parsed as { hits?: { document?: unknown }[] } | null)?.hits;
  if (!Array.isArray(hits)) return [];
  return hits
    .map((h) => h?.document)
    .filter((d): d is Record<string, unknown> => !!d && typeof d === "object" && !Array.isArray(d));
}

function safeParse(s: string): unknown {
  try {
    return JSON.parse(s);
  } catch {
    return null;
  }
}

export function hitFromDocument(doc: Record<string, unknown>): SearchHit | null {
  const hardcoverId = int(doc.id);
  const title = str(doc.title);
  if (hardcoverId === null || title === null) return null;
  if (DERIVATIVE.test(title) || doc.compilation === true) return null;
  const image = doc.image as { url?: unknown } | null | undefined;
  return {
    hardcoverId,
    title,
    authors: strs(doc.author_names),
    coverUrl: str(image?.url),
    releaseYear: int(doc.release_year),
    pages: int(doc.pages),
    rating: num(doc.rating),
    ratingsCount: int(doc.ratings_count),
    hasAudiobook: doc.has_audiobook === true,
    audioSeconds: null,
    genres: strs(doc.genres).slice(0, 4),
  };
}

/** Search hits, de-duplicated, derivatives dropped. */
export function parseSearch(results: unknown): SearchHit[] {
  const seen = new Set<number>();
  const hits: SearchHit[] = [];
  for (const doc of parseSearchDocuments(results)) {
    const hit = hitFromDocument(doc);
    if (hit && !seen.has(hit.hardcoverId)) {
      seen.add(hit.hardcoverId);
      hits.push(hit);
    }
  }
  return hits;
}

/** `books(where: {id: {_in: [...]}}) { id editions { audio_seconds users_count } }` → id → length. */
export function parseAudioLengths(books: unknown): Map<number, number> {
  const out = new Map<number, number>();
  if (!Array.isArray(books)) return out;
  for (const b of books as { id?: unknown; editions?: unknown }[]) {
    const id = int(b?.id);
    const best = bestAudioEdition(b?.editions);
    if (id !== null && best) out.set(id, best.audioSeconds);
  }
  return out;
}

export function withAudioLengths(hits: SearchHit[], lengths: Map<number, number>): SearchHit[] {
  return hits.map((h) => {
    const s = lengths.get(h.hardcoverId);
    return s ? { ...h, audioSeconds: s, hasAudiobook: true } : h;
  });
}

/** One `books` row with editions → the details the nomination form shows. */
export function parseBookDetail(book: unknown): BookDetail | null {
  if (!book || typeof book !== "object") return null;
  const b = book as Record<string, unknown>;
  const hardcoverId = int(b.id);
  const title = str(b.title);
  if (hardcoverId === null || title === null) return null;
  const image = b.image as { url?: unknown } | null | undefined;
  const tags = (b.cached_tags as Record<string, { tag?: unknown }[]> | null | undefined)?.Genre;
  const genres = Array.isArray(tags) ? tags.map((t) => str(t?.tag)).filter((t): t is string => t !== null) : [];
  const audio = bestAudioEdition(b.editions);
  const slug = str(b.slug);
  return {
    hardcoverId,
    title,
    authors: namesByRole(b.contributions, AUTHOR),
    description: (str(b.description) ?? "").slice(0, 2000),
    coverUrl: str(image?.url),
    hardcoverUrl: slug ? `https://hardcover.app/books/${slug}` : null,
    releaseYear: int(b.release_year),
    pages: int(b.pages),
    rating: num(b.rating),
    ratingsCount: int(b.ratings_count),
    hasAudiobook: audio !== null || (Array.isArray(b.editions) && b.editions.length > 0),
    audioSeconds: audio?.audioSeconds ?? null,
    genres: genres.slice(0, 5),
    narrators: audio?.narrators ?? [],
  };
}
