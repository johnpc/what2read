// The app's API, as the Postgres functions were in what2play: every write validates its input and
// names who is doing it; roundDetail hides other people's ballots while a secret round is open.
import { normalizeBallot } from "../../../shared/ballot";
import { computeResults } from "../../../shared/results";
import { isValidStars } from "../../../shared/ratings";
import {
  DESCRIPTION_MAX,
  METHODS_LIST,
  NAME_MAX,
  NOTE_MAX,
  RATING_NOTE_MAX,
  ROUND_TITLE_MAX,
  TITLE_MAX,
  type Ballot,
  type Book,
  type Lane,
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

export const lane = (v: unknown): Lane => (v === "vote" ? "vote" : "bin");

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
    addedBy: me,
    nominatedBy: null,
    pickedAt: null,
    finishedBy: [],
    doneAt: null,
    meetingAt: null,
    ratings: [],
    createdAt: now,
  };
}

const optIso = (v: unknown): string | null => {
  if (v === null || v === undefined || v === "") return null;
  const d = new Date(String(v));
  if (Number.isNaN(d.getTime())) fail("bad date");
  return d.toISOString();
};

/**
 * Rows written before the one-nomination model (2026-12-31) have `nominatedBy` = the person who
 * added the book and no `addedBy`. They become suggestion-bin entries added by that person; the
 * nominator can line one up again. Returns null when the row is already current.
 */
export function migrateLegacyBook(raw: Book | (Partial<Book> & { id: string })): Book | null {
  const b = raw as Partial<Book> & { id: string };
  const missingAdded = typeof b.addedBy !== "string" || b.addedBy.length === 0;
  const missingReading =
    !Array.isArray(b.finishedBy) || b.doneAt === undefined || b.meetingAt === undefined || !Array.isArray(b.ratings);
  if (!missingAdded && !missingReading) return null;
  const legacyNominator = typeof b.nominatedBy === "string" && b.nominatedBy ? b.nominatedBy : "Someone";
  return {
    ...(b as Book),
    addedBy: missingAdded ? legacyNominator : (b.addedBy as string),
    nominatedBy: missingAdded ? null : (b.nominatedBy ?? null),
    finishedBy: Array.isArray(b.finishedBy) ? b.finishedBy : [],
    doneAt: b.doneAt ?? null,
    meetingAt: b.meetingAt ?? null,
    ratings: Array.isArray(b.ratings) ? b.ratings : [],
  };
}

/** Rounds created before deadlines existed. */
export function migrateLegacyRound(raw: Round | (Partial<Round> & { id: string })): Round | null {
  const r = raw as Partial<Round> & { id: string };
  if (r.closesAt !== undefined && typeof r.autoClosed === "boolean") return null;
  return { ...(r as Round), closesAt: r.closesAt ?? null, autoClosed: r.autoClosed ?? false };
}

export function makeOps({ store, now = () => new Date().toISOString(), id = () => crypto.randomUUID() }: Deps) {
  const byNewest = <T extends { createdAt: string }>(list: T[]): T[] =>
    [...list].sort((a, b) => b.createdAt.localeCompare(a.createdAt));

  /** Read every book, migrating (and persisting) legacy rows on the way. */
  const allBooks = async (): Promise<Book[]> => {
    const books = await store.listBooks();
    return Promise.all(
      books.map(async (b) => {
        const migrated = migrateLegacyBook(b);
        if (!migrated) return b;
        await store.putBook(migrated);
        return migrated;
      }),
    );
  };
  const oneBook = async (bookId: string): Promise<Book | null> => {
    const b = await store.getBook(bookId);
    if (!b) return null;
    const migrated = migrateLegacyBook(b);
    if (migrated) await store.putBook(migrated);
    return migrated ?? b;
  };

  const allRounds = async (): Promise<Round[]> => (await store.listRounds()).map((r) => migrateLegacyRound(r) ?? r);
  const oneRound = async (roundId: string): Promise<Round | null> => {
    const r = await store.getRound(roundId);
    return r ? (migrateLegacyRound(r) ?? r) : null;
  };

  const closeWith = async (round: Round, winner: string, auto: boolean): Promise<void> => {
    const t = now();
    await store.putRound({ ...round, status: "closed", closedAt: t, winnerBookId: winner, autoClosed: auto });
    const book = await oneBook(winner);
    if (book && book.pickedAt === null) await store.putBook({ ...book, pickedAt: t });
  };

  /**
   * Deadlines are enforced lazily: whoever reads next closes every due round to its leader (ties:
   * the tally's first). A due round nobody voted in stays open. Returns the ids closed.
   */
  const autoCloseDue = async (): Promise<string[]> => {
    const t = now();
    const closed: string[] = [];
    for (const r of await allRounds()) {
      if (r.status !== "open" || !r.closesAt || r.closesAt > t) continue;
      const ballots = await store.listBallots(r.id);
      const winner = computeResults(r.method, r.bookIds, ballots).winners[0];
      if (!winner) continue;
      await closeWith(r, winner, true);
      closed.push(r.id);
    }
    return closed;
  };

  const openRound = async (roundId: string): Promise<Round> => {
    const round = (await oneRound(roundId)) ?? fail("no such round");
    if (round.status !== "open") fail("round is closed");
    return round;
  };

  const inOpenRound = async (bookId: string): Promise<boolean> =>
    (await store.listRounds()).some((r) => r.status === "open" && r.bookIds.includes(bookId));

  /** Free `me`'s nomination slot: the current nomination goes back to the bin (never while it's in a vote). */
  const displaceNomination = async (me: string, books: Book[]): Promise<void> => {
    const current = books.find((b) => b.nominatedBy === me && b.pickedAt === null);
    if (!current) return;
    if (await inOpenRound(current.id)) fail(`"${current.title}" is in a vote right now; wait for it to close`);
    await store.putBook({ ...current, nominatedBy: null });
  };

  return {
    async listBooks(): Promise<Book[]> {
      return byNewest(await allBooks());
    },

    /**
     * Put a book on the shelf: into the suggestion bin, or straight into your one nomination slot
     * (displacing whatever was there into the bin).
     */
    async nominateBook(meRaw: unknown, input: unknown, laneRaw: unknown): Promise<Book> {
      const me = member(meRaw);
      const book = bookFromInput(input, me, id(), now());
      const books = await allBooks();
      if (book.hardcoverId !== null) {
        const dup = books.find((b) => b.hardcoverId === book.hardcoverId && b.pickedAt === null);
        if (dup) fail(`"${dup.title}" is already on the shelf`);
      }
      if (lane(laneRaw) === "vote") {
        await displaceNomination(me, books);
        book.nominatedBy = me;
      }
      await store.putBook(book);
      return book;
    },

    /** Make a shelf book your nomination for the next vote (your previous one goes back to the bin). */
    async promoteBook(meRaw: unknown, bookId: unknown): Promise<Book> {
      const me = member(meRaw);
      const books = await allBooks();
      const book = books.find((b) => b.id === String(bookId)) ?? fail("no such book");
      if (book.pickedAt !== null) fail("that book has already been picked");
      if (book.nominatedBy === me) return book;
      if (book.nominatedBy !== null) fail(`${book.nominatedBy} already has that lined up for the vote`);
      await displaceNomination(me, books);
      const next = { ...book, nominatedBy: me };
      await store.putBook(next);
      return next;
    },

    /** Take your nomination back into the suggestion bin. */
    async withdrawBook(meRaw: unknown, bookId: unknown): Promise<Book> {
      const me = member(meRaw);
      const book = (await oneBook(String(bookId))) ?? fail("no such book");
      if (book.nominatedBy !== me) fail("that isn't your nomination");
      if (await inOpenRound(book.id)) fail("that book is in a vote right now; wait for it to close");
      const next = { ...book, nominatedBy: null };
      await store.putBook(next);
      return next;
    },

    async removeBook(meRaw: unknown, bookId: unknown): Promise<boolean> {
      const me = member(meRaw);
      const book = (await oneBook(String(bookId))) ?? fail("no such book");
      if (book.addedBy !== me || book.pickedAt !== null) fail("only the person who added a book can remove it");
      if (book.nominatedBy !== null && book.nominatedBy !== me)
        fail(`${book.nominatedBy} has it lined up for the vote; it stays until they withdraw it`);
      if (await inOpenRound(book.id)) fail("that book is in a round that is still open");
      await store.deleteBook(book.id);
      return true;
    },

    async unpickBook(bookId: unknown): Promise<boolean> {
      const book = (await oneBook(String(bookId))) ?? fail("no such book");
      // Back to the suggestion bin: whoever nominated it last time may have moved on.
      if (book.pickedAt !== null)
        await store.putBook({
          ...book,
          pickedAt: null,
          nominatedBy: null,
          finishedBy: [],
          doneAt: null,
          meetingAt: null,
          ratings: [],
        });
      return true;
    },

    autoCloseDue,

    async listRounds(): Promise<Round[]> {
      return byNewest(await allRounds());
    },

    async roundDetail(meRaw: unknown, roundId: unknown): Promise<RoundDetail> {
      const me = member(meRaw);
      const round = (await oneRound(String(roundId))) ?? fail("no such round");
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
      closesAtRaw?: unknown,
    ): Promise<string> {
      const me = member(meRaw);
      const closesAt = optIso(closesAtRaw);
      if (closesAt && closesAt <= now()) fail("the deadline must be in the future");
      if (!METHODS_LIST.includes(method as VotingMethod)) fail("unknown voting method");
      const ids = [...new Set(strs(bookIds, 200))];
      if (ids.length < 2) fail("a round needs at least 2 books");
      const books = await allBooks();
      for (const bid of ids) {
        const book = books.find((b) => b.id === bid) ?? fail("every book in a round must exist and be unpicked");
        if (book.pickedAt !== null) fail("every book in a round must exist and be unpicked");
        if (book.nominatedBy === null) fail(`"${book.title}" is in the suggestion bin; only nominations go to a vote`);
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
        closesAt,
        autoClosed: false,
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
      await closeWith(round, winner, false);
      return true;
    },

    /** While the club reads a picked book: each person marks their own progress. */
    async markFinished(meRaw: unknown, bookId: unknown, finished: unknown): Promise<Book> {
      const me = member(meRaw);
      const book = (await oneBook(String(bookId))) ?? fail("no such book");
      if (book.pickedAt === null) fail("the club isn't reading that book");
      const others = book.finishedBy.filter((n) => n !== me);
      const next = { ...book, finishedBy: finished === true ? [...others, me] : others };
      await store.putBook(next);
      return next;
    },

    /** The club is done with the read (or takes that back). Anyone may. */
    async setDone(bookId: unknown, done: unknown): Promise<Book> {
      const book = (await oneBook(String(bookId))) ?? fail("no such book");
      if (book.pickedAt === null) fail("the club isn't reading that book");
      const next = { ...book, doneAt: done === true ? (book.doneAt ?? now()) : null };
      await store.putBook(next);
      return next;
    },

    /** The one-line pitch on a shelf book; only whoever added it can write it. */
    async setNote(meRaw: unknown, bookId: unknown, noteRaw: unknown): Promise<Book> {
      const me = member(meRaw);
      const book = (await oneBook(String(bookId))) ?? fail("no such book");
      if (book.addedBy !== me) fail("only the person who added a book can write its pitch");
      const next = { ...book, note: text(noteRaw, NOTE_MAX, "note", false) };
      await store.putBook(next);
      return next;
    },

    /** Rate a picked book ½–5 in half steps (null clears yours); one rating per person, latest wins. */
    async rateBook(meRaw: unknown, bookId: unknown, starsRaw: unknown, noteRaw: unknown): Promise<Book> {
      const me = member(meRaw);
      const book = (await oneBook(String(bookId))) ?? fail("no such book");
      if (book.pickedAt === null) fail("you can rate a book once the club has picked it");
      const others = book.ratings.filter((r) => r.by !== me);
      if (starsRaw === null || starsRaw === undefined) {
        const next = { ...book, ratings: others };
        await store.putBook(next);
        return next;
      }
      const stars = Number(starsRaw);
      if (!isValidStars(stars)) fail("stars must be ½ to 5, in half steps");
      const next = {
        ...book,
        ratings: [...others, { by: me, stars, note: text(noteRaw, RATING_NOTE_MAX, "note", false), at: now() }],
      };
      await store.putBook(next);
      return next;
    },

    async setMeeting(bookId: unknown, meetingAt: unknown): Promise<Book> {
      const book = (await oneBook(String(bookId))) ?? fail("no such book");
      if (book.pickedAt === null) fail("the club isn't reading that book");
      const next = { ...book, meetingAt: optIso(meetingAt) };
      await store.putBook(next);
      return next;
    },

    async deleteRound(meRaw: unknown, roundId: unknown): Promise<boolean> {
      const me = member(meRaw);
      const round = (await oneRound(String(roundId))) ?? fail("no such round");
      if (round.createdBy !== me || round.status !== "open") fail("only the creator can delete an open round");
      await store.deleteBallots(round.id);
      await store.deleteRound(round.id);
      return true;
    },
  };
}

export type Ops = ReturnType<typeof makeOps>;
