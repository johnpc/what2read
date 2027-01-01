import { beforeEach, describe, expect, it } from "vitest";
import { makeOps, type Ops } from "./ops";
import { MemoryStore } from "./store";

let store: MemoryStore;
let ops: Ops;
let n = 0;
const A = "John";
const B = "Josh";
const C = "Yeon";
const book = (title: string, extra: Record<string, unknown> = {}) => ({ title, authors: ["X"], ...extra });

beforeEach(() => {
  store = new MemoryStore();
  n = 0;
  ops = makeOps({ store, now: () => `2026-12-31T00:00:${String(n++).padStart(2, "0")}.000Z`, id: () => `id${n}` });
});

describe("shelf: suggestion bin and one nomination each", () => {
  it("adds to the bin by default, lists newest first, stores who added", async () => {
    const b1 = await ops.nominateBook(
      A,
      book("Hail Mary", { hardcoverId: 427578, genres: ["Sci-fi"], audioSeconds: 58253 }),
      "bin",
    );
    const b2 = await ops.nominateBook(B, JSON.stringify(book("Dune")), undefined);
    expect(b1).toMatchObject({
      addedBy: A,
      nominatedBy: null,
      hardcoverId: 427578,
      genres: ["Sci-fi"],
      audioSeconds: 58253,
      pickedAt: null,
    });
    expect(b2.nominatedBy).toBeNull();
    expect((await ops.listBooks()).map((b) => b.id)).toEqual([b2.id, b1.id]);
  });

  it("lane vote lines the book up; a second one displaces the first into the bin", async () => {
    const first = await ops.nominateBook(A, book("First"), "vote");
    expect(first.nominatedBy).toBe(A);
    const second = await ops.nominateBook(A, book("Second"), "vote");
    expect(second.nominatedBy).toBe(A);
    expect((await store.getBook(first.id))?.nominatedBy).toBeNull();
    const nominated = (await ops.listBooks()).filter((b) => b.nominatedBy === A);
    expect(nominated.map((b) => b.title)).toEqual(["Second"]);
  });

  it("promote takes a bin book into my slot, never someone else's nomination", async () => {
    const mine = await ops.nominateBook(A, book("Mine"), "vote");
    const bin = await ops.nominateBook(B, book("Bin"), "bin");
    const promoted = await ops.promoteBook(A, bin.id);
    expect(promoted.nominatedBy).toBe(A);
    expect((await store.getBook(mine.id))?.nominatedBy).toBeNull();
    expect(await ops.promoteBook(A, bin.id)).toMatchObject({ nominatedBy: A }); // idempotent
    await expect(ops.promoteBook(B, bin.id)).rejects.toThrow(/John already has that lined up/);
    await expect(ops.promoteBook(B, "zzz")).rejects.toThrow(/no such book/);
  });

  it("withdraw returns my nomination to the bin; only mine", async () => {
    const mine = await ops.nominateBook(A, book("Mine"), "vote");
    await expect(ops.withdrawBook(B, mine.id)).rejects.toThrow(/isn't your nomination/);
    expect((await ops.withdrawBook(A, mine.id)).nominatedBy).toBeNull();
    await expect(ops.withdrawBook(A, "zzz")).rejects.toThrow(/no such book/);
  });

  it("refuses blanks, unknown callers, duplicates (unless the earlier copy was picked)", async () => {
    await expect(ops.nominateBook("", book("x"), "bin")).rejects.toThrow(/your name/);
    await expect(ops.nominateBook(A, book(""), "bin")).rejects.toThrow(/title/);
    await expect(ops.nominateBook(A, "[]", "bin")).rejects.toThrow(/object/);
    const b = await ops.nominateBook(A, book("Hail Mary", { hardcoverId: 1 }), "bin");
    await expect(ops.nominateBook(B, book("Hail Mary again", { hardcoverId: 1 }), "bin")).rejects.toThrow(
      /already on the shelf/,
    );
    await store.putBook({ ...b, pickedAt: "t" });
    await expect(ops.nominateBook(B, book("Hail Mary again", { hardcoverId: 1 }), "bin")).resolves.toBeTruthy();
  });

  it("the pitch can be written later, by whoever added the book", async () => {
    const b = await ops.nominateBook(A, book("T"), "bin");
    expect((await ops.setNote(A, b.id, "  read it twice ")).note).toBe("read it twice");
    await expect(ops.setNote(B, b.id, "x")).rejects.toThrow(/only the person who added/);
    expect((await ops.setNote(A, b.id, "")).note).toBe("");
    await expect(ops.setNote(A, "zzz", "x")).rejects.toThrow(/no such book/);
  });

  it("trims and caps text", async () => {
    const b = await ops.nominateBook(
      `  ${"J".repeat(50)} `,
      book(" T ", { note: "n".repeat(600), description: 5 }),
      "bin",
    );
    expect(b.addedBy).toHaveLength(40);
    expect(b.title).toBe("T");
    expect(b.note).toHaveLength(500);
    expect(b.description).toBe("");
  });

  it("remove: only who added it, not while someone else has it lined up, not in an open round", async () => {
    const b1 = await ops.nominateBook(A, book("One"), "bin");
    const b2 = await ops.nominateBook(B, book("Two"), "vote");
    await expect(ops.removeBook(B, b1.id)).rejects.toThrow(/only the person who added/);
    await expect(ops.removeBook(A, "nope")).rejects.toThrow(/no such book/);
    await ops.promoteBook(C, b1.id);
    await expect(ops.removeBook(A, b1.id)).rejects.toThrow(/Yeon has it lined up/);
    await ops.createRound(A, "r", "approval", true, [b1.id, b2.id]);
    await ops.withdrawBook(C, b1.id).catch(() => {});
    await expect(ops.removeBook(B, b2.id)).rejects.toThrow(/still open/);
    const b3 = await ops.nominateBook(A, book("Three"), "bin");
    expect(await ops.removeBook(A, b3.id)).toBe(true);
    expect(await store.getBook(b3.id)).toBeNull();
  });

  it("a nomination inside an open vote cannot be withdrawn or displaced", async () => {
    const mine = await ops.nominateBook(A, book("Mine"), "vote");
    const other = await ops.nominateBook(B, book("Other"), "vote");
    await ops.createRound(A, "r", "approval", true, [mine.id, other.id]);
    await expect(ops.withdrawBook(A, mine.id)).rejects.toThrow(/in a vote right now/);
    await expect(ops.nominateBook(A, book("Another"), "vote")).rejects.toThrow(/in a vote right now/);
    const bin = await ops.nominateBook(C, book("Bin"), "bin");
    await expect(ops.promoteBook(A, bin.id)).rejects.toThrow(/in a vote right now/);
  });
});

describe("rounds", () => {
  let ids: string[];
  beforeEach(async () => {
    ids = [];
    for (const [who, t] of [
      [A, "One"],
      [B, "Two"],
      [C, "Three"],
    ] as const)
      ids.push((await ops.nominateBook(who, book(t), "vote")).id);
  });

  it("creates with validation; only nominations may be in a round", async () => {
    await expect(ops.createRound(A, "r", "ranked", true, [ids[0]!])).rejects.toThrow(/at least 2/);
    await expect(ops.createRound(A, "r", "bogus", true, ids)).rejects.toThrow(/unknown voting method/);
    await expect(ops.createRound(A, "r", "ranked", true, [ids[0]!, "zzz"])).rejects.toThrow(/must exist/);
    await expect(ops.createRound(A, "", "ranked", true, ids)).rejects.toThrow(/round name/);
    const bin = await ops.nominateBook(A, book("Bin"), "bin");
    await expect(ops.createRound(A, "r", "ranked", true, [ids[0]!, bin.id])).rejects.toThrow(/suggestion bin/);
    const id = await ops.createRound(A, "Night", "ranked", true, [...ids, ids[0]!]);
    const rounds = await ops.listRounds();
    expect(rounds[0]).toMatchObject({
      id,
      title: "Night",
      method: "ranked",
      status: "open",
      secret: true,
      createdBy: A,
      bookIds: ids,
    });
  });

  it("ranked ballots must rank every book; secret rounds hide others until closed; closing picks", async () => {
    const r = await ops.createRound(A, "Night", "ranked", true, ids);
    await expect(ops.castBallot(A, r, { ranking: [ids[0], ids[2]] })).rejects.toThrow(/rank every book/);
    await ops.castBallot(A, r, { ranking: [ids[0], ids[2], ids[1]] });
    await ops.castBallot(B, r, JSON.stringify({ ranking: [ids[1], ids[0], ids[2]] }));
    await expect(ops.castBallot(B, r, { approved: [ids[0]] })).rejects.toThrow(/ranking/);
    await expect(ops.castBallot(B, r, { ranking: ["zzz", ids[0], ids[1]] })).rejects.toThrow(/not in this round/);
    await expect(ops.castBallot(B, "nope", { ranking: [] })).rejects.toThrow(/no such round/);

    const asB = await ops.roundDetail(B, r);
    expect(asB.ballots.map((b) => b.voter)).toEqual([B]);
    expect(asB.voters.map((v) => v.voter)).toEqual([A, B]);

    await expect(ops.closeRound(r, "zzz")).rejects.toThrow(/winner is not/);
    expect(await ops.closeRound(r, ids[0]!)).toBe(true);
    const after = await ops.roundDetail(B, r);
    expect(after.round).toMatchObject({ status: "closed", winnerBookId: ids[0] });
    expect(after.round.closedAt).not.toBeNull();
    expect(after.ballots).toHaveLength(2);
    expect((await store.getBook(ids[0]!))?.pickedAt).not.toBeNull();

    await expect(ops.castBallot(A, r, { ranking: ids })).rejects.toThrow(/closed/);
    await expect(ops.closeRound(r, ids[1]!)).rejects.toThrow(/closed/);
    await expect(ops.createRound(A, "again", "approval", false, ids)).rejects.toThrow(/unpicked/);

    // After the vote, the picked book's nominator is free to line up something new.
    const fresh = await ops.nominateBook(A, book("Next"), "vote");
    expect(fresh.nominatedBy).toBe(A);

    expect(await ops.unpickBook(ids[0]!)).toBe(true);
    expect(await store.getBook(ids[0]!)).toMatchObject({ pickedAt: null, nominatedBy: null });
    await expect(ops.unpickBook("zzz")).rejects.toThrow(/no such book/);
  });

  it("open (not secret) rounds show every ballot live; re-voting replaces, keeps createdAt", async () => {
    const r = await ops.createRound(A, "Open", "points", false, ids);
    await ops.castBallot(A, r, { points: { [ids[0]!]: 10 } });
    const first = (await ops.roundDetail(B, r)).ballots[0]!;
    await ops.castBallot(A, r, { points: { [ids[1]!]: 4 } });
    const d = await ops.roundDetail(B, r);
    expect(d.ballots).toHaveLength(1);
    expect(d.ballots[0]).toMatchObject({ voter: A, payload: { points: { [ids[1]!]: 4 } }, createdAt: first.createdAt });
    expect(d.ballots[0]!.updatedAt > first.updatedAt).toBe(true);
    await expect(ops.roundDetail(A, "zzz")).rejects.toThrow(/no such round/);
  });

  it("only the creator deletes an open round, ballots go with it", async () => {
    const r = await ops.createRound(A, "Night", "approval", true, ids);
    await ops.castBallot(B, r, { approved: [ids[0]] });
    await expect(ops.deleteRound(B, r)).rejects.toThrow(/only the creator/);
    await expect(ops.deleteRound(A, "zzz")).rejects.toThrow(/no such round/);
    expect(await ops.deleteRound(A, r)).toBe(true);
    expect(await store.listBallots(r)).toEqual([]);
    expect(await ops.listRounds()).toEqual([]);
    const r2 = await ops.createRound(A, "Night", "approval", true, ids);
    await ops.closeRound(r2, ids[1]!);
    await expect(ops.deleteRound(A, r2)).rejects.toThrow(/open round/);
  });
});

describe("legacy rows (before the one-nomination model)", () => {
  it("become bin entries added by their old nominator, persisted once, and the API never 500s", async () => {
    const legacy = {
      id: "old1",
      hardcoverId: 1,
      title: "Old",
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
      nominatedBy: "John",
      pickedAt: null,
      createdAt: "2026-12-31T00:00:00.000Z",
    } as unknown as import("../../../shared/types").Book;
    store.books.set("old1", legacy);
    const [b] = await ops.listBooks();
    expect(b).toMatchObject({ id: "old1", addedBy: "John", nominatedBy: null });
    expect(store.books.get("old1")).toMatchObject({ addedBy: "John", nominatedBy: null });
    // John can line it up again, and remove it as the one who added it.
    expect((await ops.promoteBook("John", "old1")).nominatedBy).toBe("John");
    await ops.withdrawBook("John", "old1");
    expect(await ops.removeBook("John", "old1")).toBe(true);
    // A row with neither field still reads.
    store.books.set("old2", { ...legacy, id: "old2", nominatedBy: null } as never);
    expect((await ops.listBooks())[0]).toMatchObject({ addedBy: "Someone", nominatedBy: null });
  });
});

describe("reading now and deadlines", () => {
  let ids: string[];
  beforeEach(async () => {
    ids = [];
    for (const [who, t] of [
      [A, "One"],
      [B, "Two"],
    ] as const)
      ids.push((await ops.nominateBook(who, book(t), "vote")).id);
  });

  it("finished marks, club done, meeting date; only for the current read; unpick clears them", async () => {
    await expect(ops.markFinished(A, ids[0]!, true)).rejects.toThrow(/isn't reading/);
    const r = await ops.createRound(A, "r", "approval", false, ids);
    await ops.castBallot(A, r, { approved: [ids[0]] });
    await ops.closeRound(r, ids[0]!);
    expect((await ops.markFinished(A, ids[0]!, true)).finishedBy).toEqual([A]);
    expect((await ops.markFinished(B, ids[0]!, true)).finishedBy).toEqual([A, B]);
    expect((await ops.markFinished(A, ids[0]!, false)).finishedBy).toEqual([B]);
    const met = await ops.setMeeting(ids[0]!, "2027-01-15T19:30:00-05:00");
    expect(met.meetingAt).toBe("2027-01-16T00:30:00.000Z");
    await expect(ops.setMeeting(ids[0]!, "not a date")).rejects.toThrow(/bad date/);
    expect((await ops.setMeeting(ids[0]!, null)).meetingAt).toBeNull();
    const done = await ops.setDone(ids[0]!, true);
    expect(done.doneAt).not.toBeNull();
    expect((await ops.setDone(ids[0]!, true)).doneAt).toBe(done.doneAt); // idempotent
    expect((await ops.setDone(ids[0]!, false)).doneAt).toBeNull();
    await ops.setDone(ids[0]!, true);
    await ops.unpickBook(ids[0]!);
    expect(await store.getBook(ids[0]!)).toMatchObject({
      pickedAt: null,
      finishedBy: [],
      doneAt: null,
      meetingAt: null,
    });
  });

  it("ratings: 1–5 per person on picked books, latest wins, null clears, unpick wipes", async () => {
    await expect(ops.rateBook(A, ids[0]!, 4, "")).rejects.toThrow(/once the club has picked/);
    const r = await ops.createRound(A, "r", "approval", false, ids);
    await ops.closeRound(r, ids[0]!);
    await expect(ops.rateBook(A, ids[0]!, 6, "")).rejects.toThrow(/half steps/);
    await expect(ops.rateBook(A, ids[0]!, 2.25, "")).rejects.toThrow(/half steps/);
    await expect(ops.rateBook(A, ids[0]!, 0, "")).rejects.toThrow(/half steps/);
    expect((await ops.rateBook(C, ids[0]!, 2.5, "")).ratings[0]).toMatchObject({ by: C, stars: 2.5 });
    await ops.rateBook(C, ids[0]!, null, null);
    let b = await ops.rateBook(A, ids[0]!, 4, " loved the science ");
    expect(b.ratings).toEqual([{ by: A, stars: 4, note: "loved the science", at: expect.any(String) }]);
    b = await ops.rateBook(B, ids[0]!, 2, "n".repeat(300));
    expect(b.ratings.map((x) => x.by)).toEqual([A, B]);
    expect(b.ratings[1]!.note).toHaveLength(200);
    b = await ops.rateBook(A, ids[0]!, 5, "");
    expect(b.ratings.map((x) => [x.by, x.stars])).toEqual([
      [B, 2],
      [A, 5],
    ]);
    b = await ops.rateBook(B, ids[0]!, null, null);
    expect(b.ratings.map((x) => x.by)).toEqual([A]);
    await ops.unpickBook(ids[0]!);
    expect((await store.getBook(ids[0]!))?.ratings).toEqual([]);
  });

  it("a deadline in the past is refused; a due round auto-closes to the leader on the next read", async () => {
    await expect(ops.createRound(A, "r", "approval", false, ids, "2020-01-01T00:00:00Z")).rejects.toThrow(/future/);
    await expect(ops.createRound(A, "r", "approval", false, ids, "garbage")).rejects.toThrow(/bad date/);
    const r = await ops.createRound(A, "r", "approval", false, ids, "2026-12-31T00:00:30.000Z");
    expect((await ops.listRounds())[0]).toMatchObject({
      closesAt: "2026-12-31T00:00:30.000Z",
      autoClosed: false,
      status: "open",
    });
    // Nobody voted: stays open even when due.
    n = 40;
    expect(await ops.autoCloseDue()).toEqual([]);
    expect((await ops.listRounds())[0]!.status).toBe("open");
    await ops.castBallot(B, r, { approved: [ids[1]] });
    expect(await ops.autoCloseDue()).toEqual([r]);
    const after = await ops.roundDetail(A, r);
    expect(after.round).toMatchObject({ status: "closed", autoClosed: true, winnerBookId: ids[1] });
    expect((await store.getBook(ids[1]!))?.pickedAt).not.toBeNull();
    expect(await ops.autoCloseDue()).toEqual([]);
  });

  it("legacy rounds without deadline fields still read", async () => {
    const r = await ops.createRound(A, "r", "approval", false, ids);
    const raw = store.rounds.get(r)!;
    const { closesAt: _c, autoClosed: _a, ...legacy } = raw;
    store.rounds.set(r, legacy as never);
    expect((await ops.listRounds())[0]).toMatchObject({ closesAt: null, autoClosed: false });
    expect((await ops.roundDetail(A, r)).round.autoClosed).toBe(false);
  });
});
