import { describe, expect, it } from "vitest";
import { applyPromote, applyWithdraw, lengthBalance, replaceQuestion, splitShelf } from "./shelfModel";
import type { Book } from "@shared/types";

const mk = (id: string, over: Partial<Book>): Book => ({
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
  addedBy: "A",
  nominatedBy: null,
  pickedAt: null,
  finishedBy: [],
  doneAt: null,
  meetingAt: null,
  ratings: [],
  createdAt: "",
  ...over,
});

describe("shelf", () => {
  const books = [
    mk("a", { nominatedBy: "Alice" }),
    mk("b", {}),
    mk("c", { nominatedBy: "Bob", pickedAt: "t" }),
    mk("d", { nominatedBy: "Carol" }),
  ];
  it("splits nominations, bin, picked and mine", () => {
    const s = splitShelf(books, "Alice");
    expect(s.nominations.map((b) => b.id)).toEqual(["a", "d"]);
    expect(s.bin.map((b) => b.id)).toEqual(["b"]);
    expect(s.picked.map((b) => b.id)).toEqual(["c"]);
    expect(s.mine?.id).toBe("a");
    expect(splitShelf(books, "Zed").mine).toBeNull();
    expect(splitShelf(books, null).mine).toBeNull();
  });
  it("optimistic promote frees my old slot; withdraw clears", () => {
    const next = applyPromote(books, "Alice", "b");
    expect(next.find((b) => b.id === "b")?.nominatedBy).toBe("Alice");
    expect(next.find((b) => b.id === "a")?.nominatedBy).toBeNull();
    expect(applyWithdraw(books, "d").find((b) => b.id === "d")?.nominatedBy).toBeNull();
  });
  it("reading vs read, length balance", () => {
    const list = [
      mk("r1", { pickedAt: "2", audioSeconds: 3600 }),
      mk("r2", { pickedAt: "3", audioSeconds: 7200 }),
      mk("d1", { pickedAt: "1", doneAt: "5", audioSeconds: 100 }),
      mk("x", { audioSeconds: null }),
    ];
    const s = splitShelf(list, null);
    expect(s.reading.map((b) => b.id)).toEqual(["r2", "r1"]);
    expect(s.read.map((b) => b.id)).toEqual(["d1"]);
    expect(lengthBalance(list.slice(0, 2))).toEqual({ withLength: 2, totalSeconds: 10800, avgSeconds: 5400 });
    expect(lengthBalance([])).toEqual({ withLength: 0, totalSeconds: 0, avgSeconds: 0 });
  });
  it("asks the right question", () => {
    expect(replaceQuestion(mk("a", { title: "Dune" }), "Emma")).toContain(
      "Replace “Dune” as your nomination with “Emma”",
    );
  });
});
