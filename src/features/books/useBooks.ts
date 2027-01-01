import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  BOOKS_KEY,
  fetchBooks,
  markFinished,
  nominateBook,
  promoteBook,
  rateBook,
  removeBook,
  setDone,
  setMeeting,
  setNote,
  unpickBook,
  withdrawBook,
} from "./booksApi";
import { useToastStore } from "@/components/toastStore";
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
    async (bookId) => {
      const b = await promoteBook(me, bookId);
      useToastStore.getState().ok(`Nominated “${b.title}”`);
      return b;
    },
    (list, bookId) => applyPromote(list, me, bookId),
  );
}

export function useWithdrawBook() {
  const { me } = useIdentity();
  return useBooksMutation<string>(
    async (bookId) => {
      const b = await withdrawBook(me, bookId);
      useToastStore.getState().ok(`“${b.title}” moved to suggestions`);
      return b;
    },
    (list, bookId) => applyWithdraw(list, bookId),
  );
}

export function useMarkFinished() {
  const { me } = useIdentity();
  return useBooksMutation<{ bookId: string; finished: boolean }>(
    ({ bookId, finished }) => markFinished(me, bookId, finished),
    (list, { bookId, finished }) =>
      list.map((b) =>
        b.id === bookId
          ? {
              ...b,
              finishedBy: finished
                ? [...b.finishedBy.filter((n) => n !== me), me]
                : b.finishedBy.filter((n) => n !== me),
            }
          : b,
      ),
  );
}

export function useSetDone() {
  return useBooksMutation<{ bookId: string; done: boolean }>(
    async ({ bookId, done }) => {
      const b = await setDone(bookId, done);
      if (done) useToastStore.getState().ok(`“${b.title}” moved to Read. Time for the next vote.`);
      return b;
    },
    (list, { bookId, done }) =>
      list.map((b) => (b.id === bookId ? { ...b, doneAt: done ? (b.doneAt ?? new Date().toISOString()) : null } : b)),
  );
}

export function useRateBook() {
  const { me } = useIdentity();
  return useBooksMutation<{ bookId: string; stars: number | null; note: string }>(
    async ({ bookId, stars, note }) => {
      const b = await rateBook(me, bookId, stars, note);
      if (stars)
        useToastStore.getState().ok(`Rated “${b.title}” ${Number.isInteger(stars) ? stars : stars.toFixed(1)}★`);
      return b;
    },
    (list, { bookId, stars, note }) =>
      list.map((b) =>
        b.id === bookId
          ? {
              ...b,
              ratings: [
                ...b.ratings.filter((r) => r.by !== me),
                ...(stars ? [{ by: me, stars, note, at: new Date().toISOString() }] : []),
              ],
            }
          : b,
      ),
  );
}

export function useSetNote() {
  const { me } = useIdentity();
  return useBooksMutation<{ bookId: string; note: string }>(
    ({ bookId, note }) => setNote(me, bookId, note),
    (list, { bookId, note }) => list.map((b) => (b.id === bookId ? { ...b, note } : b)),
  );
}

export function useSetMeeting() {
  return useBooksMutation<{ bookId: string; meetingAt: string | null }>(
    ({ bookId, meetingAt }) => setMeeting(bookId, meetingAt),
    (list, { bookId, meetingAt }) => list.map((b) => (b.id === bookId ? { ...b, meetingAt } : b)),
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
    (list, bookId) =>
      list.map((b) =>
        b.id === bookId
          ? { ...b, pickedAt: null, nominatedBy: null, finishedBy: [], doneAt: null, meetingAt: null }
          : b,
      ),
  );
}
