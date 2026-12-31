import { beforeEach, describe, expect, it } from "vitest";
import { makeOps, type Ops } from "./ops";
import { MemoryStore } from "./store";

let store: MemoryStore;
let ops: Ops;
let n = 0;
const A = "John";
const B = "Josh";
const book = (title: string, extra: Record<string, unknown> = {}) => ({ title, authors: ["X"], ...extra });

beforeEach(() => {
  store = new MemoryStore();
  n = 0;
  ops = makeOps({ store, now: () => `2026-12-31T00:00:${String(n++).padStart(2, "0")}.000Z`, id: () => `id${n}` });
});

describe("shelf", () => {
  it("nominates, lists newest first, stores the nominator", async () => {
    const b1 = await ops.nominateBook(
      A,
      book("Hail Mary", { hardcoverId: 427578, genres: ["Sci-fi"], audioSeconds: 58253 }),
    );
    const b2 = await ops.nominateBook(B, JSON.stringify(book("Dune")));
    expect(b1).toMatchObject({
      nominatedBy: A,
      hardcoverId: 427578,
      genres: ["Sci-fi"],
      audioSeconds: 58253,
      pickedAt: null,
    });
    expect((await ops.listBooks()).map((b) => b.id)).toEqual([b2.id, b1.id]);
  });
  it("refuses blanks, unknown callers, duplicates", async () => {
    await expect(ops.nominateBook("", book("x"))).rejects.toThrow(/your name/);
    await expect(ops.nominateBook(A, book(""))).rejects.toThrow(/title/);
    await expect(ops.nominateBook(A, "[]")).rejects.toThrow(/object/);
    await ops.nominateBook(A, book("Hail Mary", { hardcoverId: 1 }));
    await expect(ops.nominateBook(B, book("Hail Mary again", { hardcoverId: 1 }))).rejects.toThrow(
      /already on the shelf/,
    );
  });
  it("trims and caps text", async () => {
    const b = await ops.nominateBook(`  ${"J".repeat(50)} `, book(" T ", { note: "n".repeat(600), description: 5 }));
    expect(b.nominatedBy).toHaveLength(40);
    expect(b.title).toBe("T");
    expect(b.note).toHaveLength(500);
    expect(b.description).toBe("");
  });
  it("only the nominator removes an unpicked book that is not in an open round", async () => {
    const b1 = await ops.nominateBook(A, book("One"));
    const b2 = await ops.nominateBook(A, book("Two"));
    await expect(ops.removeBook(B, b1.id)).rejects.toThrow(/only the nominator/);
    await expect(ops.removeBook(A, "nope")).rejects.toThrow(/no such book/);
    await ops.createRound(A, "r", "approval", true, [b1.id, b2.id]);
    await expect(ops.removeBook(A, b1.id)).rejects.toThrow(/still open/);
    const b3 = await ops.nominateBook(A, book("Three"));
    expect(await ops.removeBook(A, b3.id)).toBe(true);
    expect(await store.getBook(b3.id)).toBeNull();
  });
});

describe("rounds", () => {
  let ids: string[];
  beforeEach(async () => {
    ids = [];
    for (const t of ["One", "Two", "Three"]) ids.push((await ops.nominateBook(A, book(t))).id);
  });

  it("creates with validation", async () => {
    await expect(ops.createRound(A, "r", "ranked", true, [ids[0]!])).rejects.toThrow(/at least 2/);
    await expect(ops.createRound(A, "r", "bogus", true, ids)).rejects.toThrow(/unknown voting method/);
    await expect(ops.createRound(A, "r", "ranked", true, [ids[0]!, "zzz"])).rejects.toThrow(/must exist/);
    await expect(ops.createRound(A, "", "ranked", true, ids)).rejects.toThrow(/round name/);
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

  it("secret rounds hide others' ballots until closed; closing picks the book", async () => {
    const r = await ops.createRound(A, "Night", "ranked", true, ids);
    await ops.castBallot(A, r, { ranking: [ids[0], ids[2], ids[1]] });
    await ops.castBallot(B, r, JSON.stringify({ ranking: [ids[1], ids[0]] }));
    await expect(ops.castBallot(B, r, { approved: [ids[0]] })).rejects.toThrow(/ranking/);
    await expect(ops.castBallot(B, r, { ranking: ["zzz"] })).rejects.toThrow(/not in this round/);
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

    await expect(ops.castBallot(A, r, { ranking: [ids[1]] })).rejects.toThrow(/closed/);
    await expect(ops.closeRound(r, ids[1]!)).rejects.toThrow(/closed/);
    await expect(ops.createRound(A, "again", "approval", false, ids)).rejects.toThrow(/unpicked/);

    expect(await ops.unpickBook(ids[0]!)).toBe(true);
    expect((await store.getBook(ids[0]!))?.pickedAt).toBeNull();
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
