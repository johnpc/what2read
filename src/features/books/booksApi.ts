import { backend, toJson, unwrap } from "@/lib/backend";
import type { Book, BookInput } from "@shared/types";

export const BOOKS_KEY = ["books"] as const;

/** AppSync hands back nullable-everything; the Lambda guarantees the real shape. */
const asBook = (b: unknown): Book => b as Book;

export async function fetchBooks(): Promise<Book[]> {
  return unwrap(await backend.queries.listBooks()).map(asBook);
}

export async function nominateBook(me: string, book: BookInput): Promise<Book> {
  return asBook(unwrap(await backend.mutations.nominateBook({ me, book: toJson(book) })));
}

export async function removeBook(me: string, bookId: string): Promise<void> {
  unwrap(await backend.mutations.removeBook({ me, bookId }));
}

export async function unpickBook(bookId: string): Promise<void> {
  unwrap(await backend.mutations.unpickBook({ bookId }));
}
