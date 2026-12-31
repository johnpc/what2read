import { describe, expect, it } from "vitest";
import { describeBallot } from "./describeBallot";

describe("describeBallot", () => {
  it("ranked: numbered in the voter's order", () => {
    expect(describeBallot("ranked", { ranking: ["c", "a"] })).toEqual([
      { bookId: "c", label: "1." },
      { bookId: "a", label: "2." },
    ]);
  });
  it("approval: ticks", () => {
    expect(describeBallot("approval", { approved: ["b"] })).toEqual([{ bookId: "b", label: "✓" }]);
  });
  it("points: most points first, zeroes dropped, singular pt", () => {
    expect(describeBallot("points", { points: { a: 1, b: 7, c: 0 } })).toEqual([
      { bookId: "b", label: "7 pts" },
      { bookId: "a", label: "1 pt" },
    ]);
  });
  it("empty or missing ballots", () => {
    expect(describeBallot("ranked", undefined)).toEqual([]);
    expect(describeBallot("approval", { ranking: ["x"] })).toEqual([]);
  });
});
