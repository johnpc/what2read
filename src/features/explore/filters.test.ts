import { describe, expect, it } from "vitest";
import { activeFilterCount, EMPTY_FILTERS, toExploreFilters } from "./filters";

describe("explore filters", () => {
  it("turns form strings into query numbers, dropping blanks and junk", () => {
    expect(toExploreFilters(EMPTY_FILTERS)).toEqual({
      genre: null,
      minHours: null,
      maxHours: null,
      minPages: null,
      maxPages: null,
      yearFrom: null,
      audiobookOnly: null,
    });
    expect(
      toExploreFilters({
        ...EMPTY_FILTERS,
        genre: "Fantasy",
        minHours: "8",
        maxHours: "abc",
        yearFrom: "0",
        audiobookOnly: true,
      }),
    ).toEqual({
      genre: "Fantasy",
      minHours: 8,
      maxHours: null,
      minPages: null,
      maxPages: null,
      yearFrom: null,
      audiobookOnly: true,
    });
    expect(activeFilterCount(EMPTY_FILTERS)).toBe(0);
    expect(activeFilterCount({ ...EMPTY_FILTERS, genre: "Fantasy", minHours: "8" })).toBe(2);
  });
});
