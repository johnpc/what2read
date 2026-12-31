import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { BOOKS_KEY, fetchBooks, nominateBook, promoteBook, removeBook, unpickBook, withdrawBook } from "./booksApi";
import { useIdentity, useName } from "@/features/access/useName";
import type { Book, BookInput, Lane } from "@shared/types";
import { applyPromote, applyWithdraw, splitShelf } from "./shelfModel";

export function useBooks() {
  const { me } = useName();
  const query = useQuery({ queryKey: BOOKS_KEY, queryFn: fetchBooks, refetchInterval: 60_000 });
  const books = query.data ?? [];
  return {
    books,
    ...splitShelf(books, me),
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
    onSettled: () => qc.invalidateQueries({ queryKey: BOOKS_KEY }),
  });
}

export function useNominateBook() {
  const { me } = useIdentity();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ book, lane }: { book: BookInput; lane: Lane }) => nominateBook(me, book, lane),
    onSuccess: (row) =>
      qc.setQueryData<Book[]>(BOOKS_KEY, (list) => [
        row,
        ...(list ?? []).map((b) =>
          row.nominatedBy && b.nominatedBy === me && b.pickedAt === null ? { ...b, nominatedBy: null } : b,
        ),
      ]),
  });
}

export function usePromoteBook() {
  const { me } = useIdentity();
  return useBooksMutation<string>(
    (bookId) => promoteBook(me, bookId),
    (list, bookId) => applyPromote(list, me, bookId),
  );
}

export function useWithdrawBook() {
  const { me } = useIdentity();
  return useBooksMutation<string>(
    (bookId) => withdrawBook(me, bookId),
    (list, bookId) => applyWithdraw(list, bookId),
  );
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
    (list, bookId) => list.map((b) => (b.id === bookId ? { ...b, pickedAt: null, nominatedBy: null } : b)),
  );
}
