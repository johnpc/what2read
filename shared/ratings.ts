import type { Rating } from "./types";

/** Stars come in half steps: 0.5, 1, 1.5 … 5. */
export const isValidStars = (v: unknown): v is number =>
  typeof v === "number" && Number.isFinite(v) && v >= 0.5 && v <= 5 && Math.round(v * 2) === v * 2;

/** Average to one decimal, count, and a histogram by whole star (halves round up). Pure. */
export function summarizeRatings(ratings: Rating[]): { avg: number | null; count: number; histogram: number[] } {
  const histogram = [0, 0, 0, 0, 0];
  let sum = 0;
  let count = 0;
  for (const r of ratings) {
    if (!isValidStars(r.stars)) continue;
    histogram[Math.ceil(r.stars) - 1]! += 1;
    sum += r.stars;
    count += 1;
  }
  return { avg: count ? Math.round((sum / count) * 10) / 10 : null, count, histogram };
}

const WORDS = ["Nope", "Meh", "Fine", "Liked it", "Loved it"] as const;
/** A word for a rating; halves read as "Fine and a half". */
export function starWord(stars: number): string {
  if (!isValidStars(stars)) return "";
  const whole = Math.floor(stars);
  const word = whole === 0 ? "Barely" : WORDS[whole - 1]!;
  return Number.isInteger(stars) ? word : `${word} and a half`;
}

/** "3.5★" style label. */
export const starsLabel = (stars: number): string => `${Number.isInteger(stars) ? stars : stars.toFixed(1)}★`;
