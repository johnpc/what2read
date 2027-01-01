import { describe, expect, it } from "vitest";
import { isValidStars, starsLabel, starWord, summarizeRatings } from "./ratings";

describe("ratings", () => {
  const r = (by: string, stars: number) => ({ by, stars, note: "", at: "" });
  it("accepts half steps only", () => {
    expect([0.5, 1, 2.5, 5].every(isValidStars)).toBe(true);
    expect([0, 0.25, 5.5, 2.75, NaN, "3"].some(isValidStars)).toBe(false);
  });
  it("averages to one decimal and buckets halves up", () => {
    expect(summarizeRatings([r("a", 4), r("b", 2.5), r("c", 5)])).toEqual({
      avg: 3.8,
      count: 3,
      histogram: [0, 0, 1, 1, 1],
    });
    expect(summarizeRatings([])).toEqual({ avg: null, count: 0, histogram: [0, 0, 0, 0, 0] });
    expect(summarizeRatings([r("a", 9)]).count).toBe(0);
  });
  it("words and labels", () => {
    expect(starWord(4)).toBe("Liked it");
    expect(starWord(3.5)).toBe("Fine and a half");
    expect(starWord(0.5)).toBe("Barely and a half");
    expect(starWord(7)).toBe("");
    expect(starsLabel(3.5)).toBe("3.5★");
    expect(starsLabel(4)).toBe("4★");
  });
});
