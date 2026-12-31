/** "16h 11m" from seconds; "" when unknown. */
export function formatDuration(seconds: number | null | undefined): string {
  if (!seconds || seconds <= 0) return "";
  const h = Math.floor(seconds / 3600);
  const m = Math.round((seconds % 3600) / 60);
  if (h === 0) return `${m}m`;
  return m === 0 ? `${h}h` : `${h}h ${m}m`;
}

/** "4.5 ★ (10,563)" or "" when unrated. */
export function formatRating(rating: number | null | undefined, count: number | null | undefined): string {
  if (rating === null || rating === undefined || rating <= 0) return "";
  const n = count ? ` (${count.toLocaleString("en-US")})` : "";
  return `${rating.toFixed(1)} ★${n}`;
}

/** "Andy Weir", "A & B", "A, B & C". */
export function formatAuthors(authors: string[]): string {
  if (authors.length <= 1) return authors[0] ?? "";
  return `${authors.slice(0, -1).join(", ")} & ${authors.at(-1)}`;
}
