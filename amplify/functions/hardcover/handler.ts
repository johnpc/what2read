import { parseAudioLengths, parseBookDetail, parseSearch, withAudioLengths } from "../../../shared/hardcover";
import type { BookDetail, SearchHit } from "../../../shared/types";

const URL = "https://api.hardcover.app/v1/graphql";
const PER_PAGE = 8;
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
  throw new Error(`unknown field ${String(field)}`);
};
