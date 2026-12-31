import { describe, expect, it } from "vitest";
import { buildWhere, hitFromBookRow, isSection, matchesFilters, orderBy } from "./explore";

const now = new Date("2026-12-31T12:00:00Z");

describe("explore", () => {
  it("knows its sections", () => {
    expect(isSection("trending")).toBe(true);
    expect(isSection("bogus")).toBe(false);
  });
  it("builds section wheres", () => {
    expect(buildWhere("new", {}, now)._and).toEqual([
      { release_date: { _gte: "2026-09-30", _lte: "2026-12-31" } },
      { users_count: { _gte: 25 } },
    ]);
    expect(buildWhere("hot", {}, now)._and).toEqual([{ release_year: { _eq: 2026 } }, { users_count: { _gte: 25 } }]);
    expect(buildWhere("topRated", {}, now)._and).toEqual([{ ratings_count: { _gte: 5000 } }]);
    expect(buildWhere("trending", {}, now)).toEqual({});
    expect(orderBy("mostRead")).toEqual({ users_read_count: "desc" });
    expect(orderBy("topRated")).toEqual({ rating: "desc" });
    expect(orderBy("trending")).toEqual({ users_count: "desc" });
  });
  it("adds filters, incl. audiobook length through editions", () => {
    const w = buildWhere(
      "mostRead",
      { genre: "Fantasy", minHours: 8, maxHours: 20, minPages: 300, yearFrom: 2000 },
      now,
    );
    expect(w._and).toContainEqual({ cached_tags: { _contains: { Genre: [{ tag: "Fantasy" }] } } });
    expect(w._and).toContainEqual({ pages: { _gte: 300 } });
    expect(w._and).toContainEqual({ release_year: { _gte: 2000 } });
    expect(w._and).toContainEqual({
      editions: { reading_format_id: { _eq: 2 }, audio_seconds: { _gte: 28800, _lte: 72000 } },
    });
    expect(buildWhere("trending", { audiobookOnly: true }, now)._and).toEqual([
      { editions: { reading_format_id: { _eq: 2 }, audio_seconds: { _is_null: false } } },
    ]);
  });
  it("maps a books row and applies client-side filters", () => {
    const hit = hitFromBookRow({
      id: 1,
      title: "T",
      image: { url: "u" },
      release_year: 2021,
      pages: 400,
      rating: 4.4,
      ratings_count: 9000,
      cached_tags: { Genre: [{ tag: "Fantasy" }, { tag: "Epic" }] },
      contributions: [{ author: { name: "Ann" }, contribution: "Author" }],
      editions: [{ audio_seconds: 36000, users_count: 5 }],
    })!;
    expect(hit).toMatchObject({
      hardcoverId: 1,
      authors: ["Ann"],
      audioSeconds: 36000,
      genres: ["Fantasy", "Epic"],
      hasAudiobook: true,
    });
    expect(matchesFilters(hit, { genre: "fantasy", minHours: 5, maxHours: 12, minPages: 300, yearFrom: 2020 })).toBe(
      true,
    );
    expect(matchesFilters(hit, { maxHours: 5 })).toBe(false);
    expect(matchesFilters(hit, { genre: "Romance" })).toBe(false);
    expect(matchesFilters(hit, { maxPages: 100 })).toBe(false);
    expect(matchesFilters({ ...hit, hasAudiobook: false, audioSeconds: null }, { audiobookOnly: true })).toBe(false);
    expect(hitFromBookRow(null)).toBeNull();
    expect(hitFromBookRow({ id: "x", title: "" })).toBeNull();
  });
});
