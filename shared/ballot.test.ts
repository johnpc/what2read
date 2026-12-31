import { describe, expect, it } from "vitest";
import {
  emptyBallot,
  isCast,
  moveInRanking,
  normalizeBallot,
  setPoints,
  toggleApproved,
  validateBallot,
} from "./ballot";

describe("ballot helpers", () => {
  it("builds empty ballots per method", () => {
    expect(emptyBallot("approval")).toEqual({ approved: [] });
    expect(emptyBallot("ranked")).toEqual({ ranking: [] });
    expect(emptyBallot("points")).toEqual({ points: {} });
  });

  it("knows when a ballot is cast", () => {
    expect(isCast("approval", { approved: [] })).toBe(false);
    expect(isCast("approval", { approved: ["a"] })).toBe(true);
    expect(isCast("ranked", { ranking: ["a"] }, 2)).toBe(false);
    expect(isCast("ranked", { ranking: ["a", "b"] }, 2)).toBe(true);
    expect(isCast("ranked", { ranking: [] }, 0)).toBe(false);
    expect(isCast("points", { points: { a: 0 } })).toBe(false);
    expect(isCast("points", { points: { a: 3 } })).toBe(true);
  });

  it("toggles approvals", () => {
    expect(toggleApproved(["a"], "b")).toEqual(["a", "b"]);
    expect(toggleApproved(["a", "b"], "a")).toEqual(["b"]);
  });

  it("moves items within a ranking and ignores out-of-range moves", () => {
    expect(moveInRanking(["a", "b", "c"], "c", -1)).toEqual(["a", "c", "b"]);
    expect(moveInRanking(["a", "b", "c"], "a", -1)).toEqual(["a", "b", "c"]);
    expect(moveInRanking(["a", "b", "c"], "zzz", 1)).toEqual(["a", "b", "c"]);
  });

  it("caps points at the budget and drops zeroes", () => {
    expect(setPoints({ a: 7 }, "b", 5)).toEqual({ a: 7, b: 3 });
    expect(setPoints({ a: 7 }, "a", 0)).toEqual({});
    expect(setPoints({}, "a", -4)).toEqual({});
    expect(setPoints({}, "a", 2.9)).toEqual({ a: 2 });
  });
});

describe("validateBallot / normalizeBallot (the server-side check)", () => {
  const C = ["a", "b", "c"];
  it("accepts each shape and strips extras", () => {
    expect(normalizeBallot("approval", { approved: ["a"], junk: 1 }, C)).toEqual({ approved: ["a"] });
    expect(normalizeBallot("ranked", { ranking: ["b", "a", "c"] }, C)).toEqual({ ranking: ["b", "a", "c"] });
    expect(normalizeBallot("points", { points: { a: 4, b: 0, c: 6 } }, C)).toEqual({ points: { a: 4, c: 6 } });
  });
  it("refuses the wrong shape for the method", () => {
    expect(() => validateBallot("approval", { ranking: ["a"] }, C)).toThrow(/approved/);
    expect(() => validateBallot("ranked", { approved: ["a"] }, C)).toThrow(/ranking/);
    expect(() => validateBallot("points", { points: ["a"] }, C)).toThrow(/points/);
    expect(() => validateBallot("points", "nope", C)).toThrow(/object/);
    expect(() => validateBallot("bogus" as never, { approved: [] }, C)).toThrow(/unknown/);
  });
  it("refuses duplicates, outsiders, bad points and over-budget", () => {
    expect(() => validateBallot("approval", { approved: ["a", "a"] }, C)).toThrow(/twice/);
    expect(() => validateBallot("ranked", { ranking: ["zzz"] }, C)).toThrow(/not in this round/);
    expect(() => validateBallot("ranked", { ranking: ["a", "b"] }, C)).toThrow(/rank every book/);
    expect(() => validateBallot("points", { points: { a: -1 } }, C)).toThrow(/non-negative/);
    expect(() => validateBallot("points", { points: { a: 1.5 } }, C)).toThrow(/whole/);
    expect(() => validateBallot("points", { points: { a: 6, b: 5 } }, C)).toThrow(/at most 10/);
  });
});
