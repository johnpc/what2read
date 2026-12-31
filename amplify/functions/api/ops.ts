// The app's API, as the Postgres functions were in what2play: every write validates its input and
// names who is doing it; roundDetail hides other people's ballots while a secret round is open.
import { normalizeBallot } from "../../../shared/ballot";
import {
  DESCRIPTION_MAX,
  METHODS_LIST,
  NAME_MAX,
  NOTE_MAX,
  ROUND_TITLE_MAX,
  TITLE_MAX,
  type Ballot,
  type Book,
  type Round,
  type RoundDetail,
  type VotingMethod,
} from "../../../shared/types";
import type { Store } from "./store";

export type Deps = { store: Store; now?: () => string; id?: () => string };

const fail = (message: string): never => {
  throw new Error(message);
};

export const text = (v: unknown, max: number, what: string, required = true): string => {
  const s = typeof v === "string" ? v.trim() : "";
  if (required && s.length === 0) fail(`${what} is required`);
  return s.slice(0, max);
};
const optInt = (v: unknown): number | null => (typeof v === "number" && Number.isInteger(v) ? v : null);
const optNum = (v: unknown): number | null => (typeof v === "number" && Number.isFinite(v) ? v : null);
const optStr = (v: unknown): string | null => (typeof v === "string" && v.trim() ? v.trim().slice(0, 1000) : null);
const strs = (v: unknown, max = 10): string[] =>
  Array.isArray(v) ? v.filter((x): x is string => typeof x === "string" && x.trim().length > 0).slice(0, max) : [];

/** A member name: whatever the person typed, trimmed, 1–40 chars. */
export const member = (v: unknown): string => text(v, NAME_MAX, "your name");

const obj = (v: unknown): Record<string, unknown> => {
  const parsed = typeof v === "string" ? JSON.parse(v) : v;
  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) fail("expected an object");
  return parsed as Record<string, unknown>;
};

export function bookFromInput(input: unknown, me: string, id: string, now: string): Book {
  const b = obj(input);
  return {
    id,
    hardcoverId: optInt(b.hardcoverId),
    title: text(b.title, TITLE_MAX, "title"),
    authors: strs(b.authors),
    description: text(b.description, DESCRIPTION_MAX, "description", false),
    coverUrl: optStr(b.coverUrl),
    hardcoverUrl: optStr(b.hardcoverUrl),
    releaseYear: optInt(b.releaseYear),
    pages: optInt(b.pages),
    rating: optNum(b.rating),
    ratingsCount: optInt(b.ratingsCount),
    genres: strs(b.genres),
    hasAudiobook: b.hasAudiobook === true,
    audioSeconds: optInt(b.audioSeconds),
    narrators: strs(b.narrators),
    note: text(b.note, NOTE_MAX, "note", false),
    nominatedBy: me,
    pickedAt: null,
    createdAt: now,
  };
}

export function makeOps({ store, now = () => new Date().toISOString(), id = () => crypto.randomUUID() }: Deps) {
  const byNewest = <T extends { createdAt: string }>(list: T[]): T[] =>
    [...list].sort((a, b) => b.createdAt.localeCompare(a.createdAt));

  const openRound = async (roundId: string): Promise<Round> => {
    const round = (await store.getRound(roundId)) ?? fail("no such round");
    if (round.status !== "open") fail("round is closed");
    return round;
  };

  return {
    async listBooks(): Promise<Book[]> {
      return byNewest(await store.listBooks());
    },

    async nominateBook(meRaw: unknown, input: unknown): Promise<Book> {
      const me = member(meRaw);
      const book = bookFromInput(input, me, id(), now());
      if (book.hardcoverId !== null) {
        const dup = (await store.listBooks()).find((b) => b.hardcoverId === book.hardcoverId);
        if (dup) fail(`"${dup.title}" is already on the shelf`);
      }
      await store.putBook(book);
      return book;
    },

    async removeBook(meRaw: unknown, bookId: unknown): Promise<boolean> {
      const me = member(meRaw);
      const book = (await store.getBook(String(bookId))) ?? fail("no such book");
      if (book.nominatedBy !== me || book.pickedAt !== null) fail("only the nominator can remove an unpicked book");
      const inOpenRound = (await store.listRounds()).some((r) => r.status === "open" && r.bookIds.includes(book.id));
      if (inOpenRound) fail("that book is in a round that is still open");
      await store.deleteBook(book.id);
      return true;
    },

    async unpickBook(bookId: unknown): Promise<boolean> {
      const book = (await store.getBook(String(bookId))) ?? fail("no such book");
      if (book.pickedAt !== null) await store.putBook({ ...book, pickedAt: null });
      return true;
    },

    async listRounds(): Promise<Round[]> {
      return byNewest(await store.listRounds());
    },

    async roundDetail(meRaw: unknown, roundId: unknown): Promise<RoundDetail> {
      const me = member(meRaw);
      const round = (await store.getRound(String(roundId))) ?? fail("no such round");
      const all = [...(await store.listBallots(round.id))].sort((a, b) => a.updatedAt.localeCompare(b.updatedAt));
      const reveal = round.status === "closed" || !round.secret;
      return {
        round,
        bookIds: round.bookIds,
        ballots: all.filter((b) => reveal || b.voter === me),
        voters: all.map((b) => ({ voter: b.voter, updatedAt: b.updatedAt })),
      };
    },

    async createRound(
      meRaw: unknown,
      title: unknown,
      method: unknown,
      secret: unknown,
      bookIds: unknown,
    ): Promise<string> {
      const me = member(meRaw);
      if (!METHODS_LIST.includes(method as VotingMethod)) fail("unknown voting method");
      const ids = [...new Set(strs(bookIds, 200))];
      if (ids.length < 2) fail("a round needs at least 2 books");
      const books = await store.listBooks();
      for (const bid of ids) {
        const book = books.find((b) => b.id === bid);
        if (!book || book.pickedAt !== null) fail("every book in a round must exist and be unpicked");
      }
      const round: Round = {
        id: id(),
        title: text(title, ROUND_TITLE_MAX, "round name"),
        method: method as VotingMethod,
        status: "open",
        secret: secret === true,
        createdBy: me,
        bookIds: ids,
        winnerBookId: null,
        createdAt: now(),
        closedAt: null,
      };
      await store.putRound(round);
      return round.id;
    },

    async castBallot(meRaw: unknown, roundId: unknown, payload: unknown): Promise<boolean> {
      const me = member(meRaw);
      const round = await openRound(String(roundId));
      const clean = normalizeBallot(
        round.method,
        typeof payload === "string" ? JSON.parse(payload) : payload,
        round.bookIds,
      );
      const existing = (await store.listBallots(round.id)).find((b) => b.voter === me);
      const t = now();
      const ballot: Ballot = {
        roundId: round.id,
        voter: me,
        payload: clean,
        createdAt: existing?.createdAt ?? t,
        updatedAt: t,
      };
      await store.putBallot(ballot);
      return true;
    },

    async closeRound(roundId: unknown, winnerBookId: unknown): Promise<boolean> {
      const round = await openRound(String(roundId));
      const winner = String(winnerBookId);
      if (!round.bookIds.includes(winner)) fail("winner is not in this round");
      const t = now();
      await store.putRound({ ...round, status: "closed", closedAt: t, winnerBookId: winner });
      const book = await store.getBook(winner);
      if (book && book.pickedAt === null) await store.putBook({ ...book, pickedAt: t });
      return true;
    },

    async deleteRound(meRaw: unknown, roundId: unknown): Promise<boolean> {
      const me = member(meRaw);
      const round = (await store.getRound(String(roundId))) ?? fail("no such round");
      if (round.createdBy !== me || round.status !== "open") fail("only the creator can delete an open round");
      await store.deleteBallots(round.id);
      await store.deleteRound(round.id);
      return true;
    },
  };
}

export type Ops = ReturnType<typeof makeOps>;
