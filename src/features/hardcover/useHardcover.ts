import { useQuery } from "@tanstack/react-query";
import { backend, unwrap } from "@/lib/backend";
import type { BookDetail, SearchHit } from "@shared/types";

export function useBookSearch(term: string) {
  const q = term.trim();
  return useQuery({
    queryKey: ["hardcover", "search", q.toLowerCase()],
    queryFn: async () => unwrap(await backend.queries.searchBooks({ q })).map((h) => h as SearchHit),
    enabled: q.length >= 2,
    staleTime: 10 * 60_000,
  });
}

export function useBookDetail(hardcoverId: number | null) {
  return useQuery({
    queryKey: ["hardcover", "book", hardcoverId],
    queryFn: async () => unwrap(await backend.queries.bookDetail({ hardcoverId: hardcoverId! })) as BookDetail,
    enabled: hardcoverId !== null,
    staleTime: 60 * 60_000,
  });
}
