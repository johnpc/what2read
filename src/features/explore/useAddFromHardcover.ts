import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { backend, unwrap } from "@/lib/backend";
import type { BookDetail, BookInput, Lane, SearchHit } from "@shared/types";
import { useNominateBook } from "@/features/books/useBooks";
import { useToastStore } from "@/components/toastStore";

export function inputFromDetail(d: BookDetail): BookInput {
  return {
    hardcoverId: d.hardcoverId,
    title: d.title,
    authors: d.authors,
    description: d.description,
    coverUrl: d.coverUrl,
    hardcoverUrl: d.hardcoverUrl,
    releaseYear: d.releaseYear,
    pages: d.pages,
    rating: d.rating,
    ratingsCount: d.ratingsCount,
    genres: d.genres,
    hasAudiobook: d.hasAudiobook,
    audioSeconds: d.audioSeconds,
    narrators: d.narrators,
    note: "",
  };
}

/**
 * One tap on an Explore card: fetch the full Hardcover record (blurb, narrator, link), then
 * suggest it or nominate it. `busyId` tells cards which one is in flight.
 */
export function useAddFromHardcover() {
  const nominate = useNominateBook();
  const qc = useQueryClient();
  const [busyId, setBusyId] = useState<number | null>(null);
  const add = async (hit: SearchHit, lane: Lane): Promise<void> => {
    setBusyId(hit.hardcoverId);
    try {
      const detail = await qc.fetchQuery({
        queryKey: ["hardcover", "book", hit.hardcoverId],
        queryFn: async () => unwrap(await backend.queries.bookDetail({ hardcoverId: hit.hardcoverId })) as BookDetail,
        staleTime: 60 * 60_000,
      });
      await nominate.mutateAsync({ book: inputFromDetail(detail), lane });
      useToastStore.getState().ok(lane === "vote" ? `Nominated “${detail.title}”` : `Suggested “${detail.title}”`);
    } finally {
      setBusyId(null);
    }
  };
  return { add, busyId };
}
