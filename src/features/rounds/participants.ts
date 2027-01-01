import type { Book, RoundDetail } from "@shared/types";

/** People expected to vote: whoever has a book in the round, plus anyone who already voted. */
export function participants(detail: RoundDetail, booksById: Map<string, Book>): string[] {
  const names = new Set<string>();
  for (const id of detail.bookIds) {
    const n = booksById.get(id)?.nominatedBy;
    if (n) names.add(n);
  }
  for (const v of detail.voters) names.add(v.voter);
  return [...names].sort((a, b) => a.localeCompare(b));
}
