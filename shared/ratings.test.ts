import { describe, expect, it } from "vitest";
import { summarizeRatings } from "./ratings";

describe("summarizeRatings", () => {
  it("averages to one decimal and counts per star", () => {
    const r = (by: string, stars: number) => ({ by, stars, note: "", at: "" });
    expect(summarizeRatings([r("a", 4), r("b", 2), r("c", 5)])).toEqual({
      avg: 3.7,
      count: 3,
      histogram: [0, 1, 0, 1, 1],
    });
    expect(summarizeRatings([])).toEqual({ avg: null, count: 0, histogram: [0, 0, 0, 0, 0] });
    expect(summarizeRatings([r("a", 9)]).count).toBe(0);
  });
});
