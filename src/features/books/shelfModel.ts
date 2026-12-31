import type { Book } from "@shared/types";

/** The shelf, split the way the screen shows it. Pure, so it's unit-tested. */
export function splitShelf(books: Book[], me: string | null) {
  const unpicked = books.filter((b) => b.pickedAt === null);
  const nominations = unpicked.filter((b) => b.nominatedBy !== null);
  return {
    nominations,
    bin: unpicked.filter((b) => b.nominatedBy === null),
    picked: books.filter((b) => b.pickedAt !== null),
    mine: me ? (nominations.find((b) => b.nominatedBy === me) ?? null) : null,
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
