import type { Rating } from "./types";

/** Average to one decimal, count, and a 1–5 histogram. Pure, for cards and tests. */
export function summarizeRatings(ratings: Rating[]): { avg: number | null; count: number; histogram: number[] } {
  const histogram = [0, 0, 0, 0, 0];
  let sum = 0;
  for (const r of ratings) {
    if (r.stars >= 1 && r.stars <= 5) {
      histogram[r.stars - 1]! += 1;
      sum += r.stars;
    }
  }
  const count = histogram.reduce((a, b) => a + b, 0);
  return { avg: count ? Math.round((sum / count) * 10) / 10 : null, count, histogram };
}

export const STAR_WORDS = ["", "Nope", "Meh", "Fine", "Liked it", "Loved it"] as const;
