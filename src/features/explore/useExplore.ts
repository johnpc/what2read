import { useQuery } from "@tanstack/react-query";
import { backend, unwrap } from "@/lib/backend";
import type { ExploreFilters, Section } from "@shared/explore";
import type { SearchHit } from "@shared/types";

export function useExplore(section: Section, filters: ExploreFilters) {
  return useQuery({
    queryKey: ["explore", section, filters],
    queryFn: async () =>
      unwrap(
        await backend.queries.exploreBooks({
          section,
          genre: filters.genre ?? undefined,
          minHours: filters.minHours ?? undefined,
          maxHours: filters.maxHours ?? undefined,
          minPages: filters.minPages ?? undefined,
          maxPages: filters.maxPages ?? undefined,
          yearFrom: filters.yearFrom ?? undefined,
          audiobookOnly: filters.audiobookOnly ?? undefined,
        }),
      ).map((h) => h as SearchHit),
    staleTime: 10 * 60_000,
  });
}
