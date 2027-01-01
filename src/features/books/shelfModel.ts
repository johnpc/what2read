import type { Book } from "@shared/types";

/** The shelf, split the way the screen shows it. Pure, so it's unit-tested. */
export function splitShelf(books: Book[], me: string | null) {
  const unpicked = books.filter((b) => b.pickedAt === null);
  const nominations = unpicked.filter((b) => b.nominatedBy !== null);
  const picked = books.filter((b) => b.pickedAt !== null);
  const byPicked = (a: Book, b: Book) => (b.pickedAt ?? "").localeCompare(a.pickedAt ?? "");
  return {
    nominations,
    bin: unpicked.filter((b) => b.nominatedBy === null),
    picked,
    /** What the club is reading now (picked, not yet marked done), newest pick first. */
    reading: picked.filter((b) => b.doneAt === null).sort(byPicked),
    /** Finished reads, most recent first. */
    read: picked.filter((b) => b.doneAt !== null).sort((a, b) => (b.doneAt ?? "").localeCompare(a.doneAt ?? "")),
    mine: me ? (nominations.find((b) => b.nominatedBy === me) ?? null) : null,
  };
}

/** Total and average audiobook length of a set of books, for the "length balance" line. */
export function lengthBalance(books: Book[]): { withLength: number; totalSeconds: number; avgSeconds: number } {
  const lengths = books.map((b) => b.audioSeconds ?? 0).filter((s) => s > 0);
  const total = lengths.reduce((a, b) => a + b, 0);
  return {
    withLength: lengths.length,
    totalSeconds: total,
    avgSeconds: lengths.length ? Math.round(total / lengths.length) : 0,
  };
}

/** What to ask before lining a book up when another one already holds your slot. */
export const replaceQuestion = (current: Book, next: string): string =>
  `Replace “${current.title}” as your nomination with “${next}”? “${current.title}” goes back to the suggestion bin.`;

/** Optimistic shelf edits, shared by the hooks. */
export const applyPromote = (list: Book[], me: string, bookId: string): Book[] =>
  list.map((b) =>
    b.id === bookId
      ? { ...b, nominatedBy: me }
      : b.nominatedBy === me && b.pickedAt === null
        ? { ...b, nominatedBy: null }
        : b,
  );
export const applyWithdraw = (list: Book[], bookId: string): Book[] =>
  list.map((b) => (b.id === bookId ? { ...b, nominatedBy: null } : b));
