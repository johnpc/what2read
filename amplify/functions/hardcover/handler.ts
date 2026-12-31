import { parseAudioLengths, parseBookDetail, parseSearch, withAudioLengths } from "../../../shared/hardcover";
import {
  buildWhere,
  hitFromBookRow,
  isSection,
  matchesFilters,
  orderBy,
  type ExploreFilters,
} from "../../../shared/explore";
import type { BookDetail, SearchHit } from "../../../shared/types";

const URL = "https://api.hardcover.app/v1/graphql";
const PER_PAGE = 16;
/** Hardcover allows 60 requests a minute per token; a search costs two. */
const CACHE_TTL_MS = 10 * 60_000;
const BUDGET_PER_MINUTE = 50;

/** Amplify's function resolver puts fieldName at the top level; plain AppSync puts it under info. */
type Event = { fieldName?: string; info?: { fieldName?: string }; arguments?: Record<string, unknown> };

const cache = new Map<string, { at: number; value: unknown }>();
const budget = { minute: 0, used: 0 };

function spend(n: number): void {
  const minute = Math.floor(Date.now() / 60_000);
  if (budget.minute !== minute) Object.assign(budget, { minute, used: 0 });
  if (budget.used + n > BUDGET_PER_MINUTE) throw new Error("Hardcover is busy, try again in a minute");
  budget.used += n;
}

async function cached<T>(key: string, make: () => Promise<T>): Promise<T> {
  const hit = cache.get(key);
  if (hit && Date.now() - hit.at < CACHE_TTL_MS) return hit.value as T;
  const value = await make();
  cache.set(key, { at: Date.now(), value });
  return value;
}

async function graphql<T>(query: string, variables: Record<string, unknown>): Promise<T> {
  const key = process.env.HARDCOVER_API_KEY;
  if (!key) throw new Error("HARDCOVER_API_KEY is not set");
  const res = await fetch(URL, {
    method: "POST",
    headers: {
      "content-type": "application/json",
      authorization: key.startsWith("Bearer ") ? key : `Bearer ${key}`,
      "user-agent": "what2read/1.0 (https://what2read.jpc.io)",
    },
    body: JSON.stringify({ query, variables }),
    signal: AbortSignal.timeout(15_000),
  });
  if (!res.ok) throw new Error(`Hardcover returned ${res.status}`);
  const body = (await res.json()) as { data?: T; errors?: { message: string }[] };
  if (body.errors?.length) throw new Error(`Hardcover: ${body.errors.map((e) => e.message).join("; ")}`);
  if (!body.data) throw new Error("Hardcover returned no data");
  return body.data;
}

const SEARCH = `query Search($q: String!, $n: Int!) {
  search(query: $q, query_type: "Book", per_page: $n, page: 1) { results }
}`;

const AUDIO = `query Audio($ids: [Int!]!) {
  books(where: { id: { _in: $ids } }) {
    id
    editions(where: { reading_format_id: { _eq: 2 }, audio_seconds: { _is_null: false } },
             order_by: { users_count: desc }, limit: 3) { audio_seconds users_count }
  }
}`;

const DETAIL = `query Detail($id: Int!) {
  books(where: { id: { _eq: $id } }, limit: 1) {
    id title slug pages rating ratings_count release_year description
    image { url }
    cached_tags
    contributions { author { name } contribution }
    editions(where: { reading_format_id: { _eq: 2 } }, order_by: { users_count: desc }, limit: 5) {
      audio_seconds users_count
      contributions { author { name } contribution }
    }
  }
}`;

const EXPLORE_FIELDS = `id title pages rating ratings_count release_year users_count
    image { url }
    cached_tags
    contributions { author { name } contribution }
    editions(where: { reading_format_id: { _eq: 2 }, audio_seconds: { _is_null: false } },
             order_by: { users_count: desc }, limit: 1) { audio_seconds users_count }`;

const EXPLORE = `query Explore($where: books_bool_exp!, $order: [books_order_by!], $n: Int!) {
  books(where: $where, order_by: $order, limit: $n) { ${EXPLORE_FIELDS} }
}`;

const TRENDING = `query Trending($from: date!, $to: date!) {
  books_trending(from: $from, to: $to, limit: 40, offset: 0) { ids }
}`;

const BY_IDS = `query ByIds($ids: [Int!]!, $where: books_bool_exp!) {
  books(where: { _and: [{ id: { _in: $ids } }, $where] }) { ${EXPLORE_FIELDS} }
}`;

const EXPLORE_LIMIT = 24;

async function exploreBooks(section: unknown, filters: ExploreFilters): Promise<SearchHit[]> {
  if (!isSection(section)) throw new Error("unknown section");
  const key = `explore:${section}:${JSON.stringify(filters)}`;
  return cached(key, async () => {
    const where = buildWhere(section, filters);
    let rows: unknown[];
    if (section === "trending") {
      spend(2);
      const to = new Date();
      const from = new Date(to);
      from.setDate(from.getDate() - 30);
      const t = await graphql<{ books_trending?: { ids?: number[] } }>(TRENDING, {
        from: from.toISOString().slice(0, 10),
        to: to.toISOString().slice(0, 10),
      });
      const ids = t.books_trending?.ids ?? [];
      if (ids.length === 0) return [];
      const data = await graphql<{ books?: unknown[] }>(BY_IDS, { ids, where });
      const byId = new Map((data.books ?? []).map((b) => [Number((b as { id: unknown }).id), b]));
      rows = ids.map((id) => byId.get(id)).filter((b): b is unknown => b !== undefined); // keep trending order
    } else {
      spend(1);
      const data = await graphql<{ books?: unknown[] }>(EXPLORE, {
        where,
        order: [orderBy(section)],
        n: EXPLORE_LIMIT,
      });
      rows = data.books ?? [];
    }
    return rows
      .map(hitFromBookRow)
      .filter((h): h is SearchHit => h !== null && matchesFilters(h, filters))
      .slice(0, EXPLORE_LIMIT);
  });
}

async function searchBooks(q: string): Promise<SearchHit[]> {
  const term = q.trim().toLowerCase().slice(0, 120);
  if (term.length < 2) return [];
  return cached(`search:${term}`, async () => {
    spend(2);
    const data = await graphql<{ search?: { results?: unknown } }>(SEARCH, { q: term, n: PER_PAGE });
    const hits = parseSearch(data.search?.results);
    if (hits.length === 0) return hits;
    const audio = await graphql<{ books?: unknown }>(AUDIO, { ids: hits.map((h) => h.hardcoverId) });
    return withAudioLengths(hits, parseAudioLengths(audio.books));
  });
}

async function bookDetail(id: number): Promise<BookDetail> {
  if (!Number.isInteger(id) || id <= 0) throw new Error("bad hardcoverId");
  return cached(`book:${id}`, async () => {
    spend(1);
    const data = await graphql<{ books?: unknown[] }>(DETAIL, { id });
    const detail = parseBookDetail(data.books?.[0]);
    if (!detail) throw new Error("Hardcover has no data for that book");
    return detail;
  });
}

export const handler = async (event: Event): Promise<unknown> => {
  const field = event.fieldName ?? event.info?.fieldName;
  const args = event.arguments ?? {};
  if (field === "searchBooks") return searchBooks(String(args.q ?? ""));
  if (field === "bookDetail") return bookDetail(Number(args.hardcoverId));
  if (field === "exploreBooks") {
    const num = (v: unknown): number | null => (typeof v === "number" && Number.isFinite(v) && v > 0 ? v : null);
    return exploreBooks(args.section, {
      genre: typeof args.genre === "string" && args.genre ? args.genre : null,
      minHours: num(args.minHours),
      maxHours: num(args.maxHours),
      minPages: num(args.minPages),
      maxPages: num(args.maxPages),
      yearFrom: num(args.yearFrom),
      audiobookOnly: args.audiobookOnly === true,
    });
  }
  throw new Error(`unknown field ${String(field)}`);
};
