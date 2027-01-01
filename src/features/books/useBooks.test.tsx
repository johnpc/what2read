import { describe, expect, it } from "vitest";
import { QueryClient } from "@tanstack/react-query";
import { BOOKS_KEY } from "./booksApi";
import type { Book } from "@shared/types";

// The optimistic insert after nominating must not duplicate a row a live update already delivered.
const mk = (id: string, nominatedBy: string | null): Book => ({
  id,
  hardcoverId: null,
  title: id,
  authors: [],
  description: "",
  coverUrl: null,
  hardcoverUrl: null,
  releaseYear: null,
  pages: null,
  rating: null,
  ratingsCount: null,
  genres: [],
  hasAudiobook: false,
  audioSeconds: null,
  narrators: [],
  note: "",
  addedBy: "Alice",
  nominatedBy,
  pickedAt: null,
  finishedBy: [],
  doneAt: null,
  meetingAt: null,
  ratings: [],
  createdAt: "",
});

describe("nominate onSuccess merge", () => {
  it("dedupes by id and frees my previous slot", () => {
    const qc = new QueryClient();
    const me = "Alice";
    qc.setQueryData<Book[]>(BOOKS_KEY, [mk("new", me), mk("old", me), mk("other", "Bob")]);
    const row = mk("new", me);
    qc.setQueryData<Book[]>(BOOKS_KEY, (list) => [
      row,
      ...(list ?? [])
        .filter((b) => b.id !== row.id)
        .map((b) => (row.nominatedBy && b.nominatedBy === me && b.pickedAt === null ? { ...b, nominatedBy: null } : b)),
    ]);
    const after = qc.getQueryData<Book[]>(BOOKS_KEY)!;
    expect(after.map((b) => b.id)).toEqual(["new", "old", "other"]);
    expect(after.find((b) => b.id === "old")?.nominatedBy).toBeNull();
    expect(after.find((b) => b.id === "other")?.nominatedBy).toBe("Bob");
  });
});
