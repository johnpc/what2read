import { backend, toJson, unwrap } from "@/lib/backend";
import type { Book, BookInput, Lane } from "@shared/types";

export const BOOKS_KEY = ["books"] as const;

/** AppSync hands back nullable-everything; the Lambda guarantees the real shape. */
const asBook = (b: unknown): Book => b as Book;

export async function fetchBooks(): Promise<Book[]> {
  return unwrap(await backend.queries.listBooks()).map(asBook);
}

export async function nominateBook(me: string, book: BookInput, lane: Lane): Promise<Book> {
  return asBook(unwrap(await backend.mutations.nominateBook({ me, book: toJson(book), lane })));
}

export async function promoteBook(me: string, bookId: string): Promise<Book> {
  return asBook(unwrap(await backend.mutations.promoteBook({ me, bookId })));
}

export async function withdrawBook(me: string, bookId: string): Promise<Book> {
  return asBook(unwrap(await backend.mutations.withdrawBook({ me, bookId })));
}

export async function markFinished(me: string, bookId: string, finished: boolean): Promise<Book> {
  return asBook(unwrap(await backend.mutations.markFinished({ me, bookId, finished })));
}

export async function setDone(bookId: string, done: boolean): Promise<Book> {
  return asBook(unwrap(await backend.mutations.setDone({ bookId, done })));
}

export async function setNote(me: string, bookId: string, note: string): Promise<Book> {
  return asBook(unwrap(await backend.mutations.setNote({ me, bookId, note })));
}

export async function rateBook(me: string, bookId: string, stars: number | null, note: string): Promise<Book> {
  return asBook(unwrap(await backend.mutations.rateBook({ me, bookId, stars: stars ?? undefined, note })));
}

export async function setMeeting(bookId: string, meetingAt: string | null): Promise<Book> {
  return asBook(unwrap(await backend.mutations.setMeeting({ bookId, meetingAt: meetingAt ?? undefined })));
}

export async function removeBook(me: string, bookId: string): Promise<void> {
  unwrap(await backend.mutations.removeBook({ me, bookId }));
}

export async function unpickBook(bookId: string): Promise<void> {
  unwrap(await backend.mutations.unpickBook({ bookId }));
}
