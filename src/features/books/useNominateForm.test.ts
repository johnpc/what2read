import { describe, expect, it } from "vitest";
import { draftFromDetail, splitAuthors, toInput, validateDraft } from "./useNominateForm";
import type { BookDetail } from "@shared/types";

const detail: BookDetail = {
  hardcoverId: 427578,
  title: "Project Hail Mary",
  authors: ["Andy Weir"],
  description: "Ryland Grace…",
  coverUrl: "https://img/x.jpg",
  hardcoverUrl: "https://hardcover.app/books/project-hail-mary",
  releaseYear: 2021,
  pages: 476,
  rating: 4.5,
  ratingsCount: 10563,
  hasAudiobook: true,
  audioSeconds: 58253,
  genres: ["Science Fiction"],
  narrators: ["Ray Porter"],
};

describe("nominate form", () => {
  it("seeds the draft from Hardcover or blank", () => {
    expect(draftFromDetail(detail)).toEqual({
      title: "Project Hail Mary",
      authors: "Andy Weir",
      description: "Ryland Grace…",
      note: "",
    });
    expect(draftFromDetail(null)).toEqual({ title: "", authors: "", description: "", note: "" });
  });
  it("splits authors", () => {
    expect(splitAuthors("A, B and C & D; E")).toEqual(["A", "B", "C", "D", "E"]);
    expect(splitAuthors("")).toEqual([]);
  });
  it("builds the input, keeping Hardcover facts and the person's edits", () => {
    const input = toInput({ ...draftFromDetail(detail), note: "  loved the film ", title: " Hail Mary " }, detail);
    expect(input).toMatchObject({
      hardcoverId: 427578,
      title: "Hail Mary",
      authors: ["Andy Weir"],
      audioSeconds: 58253,
      narrators: ["Ray Porter"],
      note: "loved the film",
    });
    expect(toInput({ title: "Manual", authors: "Me", description: "", note: "" }, null)).toMatchObject({
      hardcoverId: null,
      coverUrl: null,
      hasAudiobook: false,
      audioSeconds: null,
      genres: [],
    });
  });
  it("validates", () => {
    expect(validateDraft({ title: " ", authors: "", description: "", note: "" })).toMatch(/title/);
    expect(validateDraft({ title: "x", authors: "", description: "", note: "" })).toBeNull();
  });
});
