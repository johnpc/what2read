import { describe, expect, it } from "vitest";
import { formatAuthors, formatDuration, formatRating } from "./format";

describe("format", () => {
  it("durations", () => {
    expect(formatDuration(58253)).toBe("16h 11m");
    expect(formatDuration(3600)).toBe("1h");
    expect(formatDuration(1500)).toBe("25m");
    expect(formatDuration(null)).toBe("");
    expect(formatDuration(0)).toBe("");
  });
  it("ratings", () => {
    expect(formatRating(4.512, 10563)).toBe("4.5 ★ (10,563)");
    expect(formatRating(4.8, null)).toBe("4.8 ★");
    expect(formatRating(null, 5)).toBe("");
    expect(formatRating(0, 5)).toBe("");
  });
  it("authors", () => {
    expect(formatAuthors([])).toBe("");
    expect(formatAuthors(["A"])).toBe("A");
    expect(formatAuthors(["A", "B"])).toBe("A & B");
    expect(formatAuthors(["A", "B", "C"])).toBe("A, B & C");
  });
});
