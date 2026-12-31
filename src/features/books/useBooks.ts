import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { BOOKS_KEY, fetchBooks, nominateBook, removeBook, unpickBook } from "./booksApi";
import { useIdentity } from "@/features/access/useName";
import type { Book, BookInput } from "@shared/types";

export function useBooks() {
  const query = useQuery({ queryKey: BOOKS_KEY, queryFn: fetchBooks, refetchInterval: 30_000 });
  const books = query.data ?? [];
  return {
    books,
    shelf: books.filter((b) => b.pickedAt === null),
    picked: books.filter((b) => b.pickedAt !== null),
    isLoading: query.isPending,
    isError: query.isError,
    refetch: query.refetch,
  };
}

/** Optimistic list edit: apply at press time, roll back on error, no refetch on success. */
function useBooksMutation<V>(mutationFn: (v: V) => Promise<unknown>, apply: (list: Book[], v: V) => Book[]) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn,
    onMutate: async (v: V) => {
      await qc.cancelQueries({ queryKey: BOOKS_KEY });
      const prev = qc.getQueryData<Book[]>(BOOKS_KEY);
      qc.setQueryData<Book[]>(BOOKS_KEY, (list) => apply(list ?? [], v));
      return { prev };
    },
    onError: (_e, _v, ctx) => {
      if (ctx?.prev) qc.setQueryData(BOOKS_KEY, ctx.prev);
    },
  });
}

export function useNominateBook() {
  const { me } = useIdentity();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (book: BookInput) => nominateBook(me, book),
    onSuccess: (row) => qc.setQueryData<Book[]>(BOOKS_KEY, (list) => [row, ...(list ?? [])]),
  });
}

export function useRemoveBook() {
  const { me } = useIdentity();
  return useBooksMutation<string>(
    (bookId) => removeBook(me, bookId),
    (list, bookId) => list.filter((b) => b.id !== bookId),
  );
}

export function useUnpickBook() {
  return useBooksMutation<string>(
    (bookId) => unpickBook(bookId),
    (list, bookId) => list.map((b) => (b.id === bookId ? { ...b, pickedAt: null } : b)),
  );
}
