import { useQuery } from "@tanstack/react-query";
import { fetchBooks, BOOKS_KEY } from "@/features/books/booksApi";
import { fetchRounds, ROUNDS_KEY } from "@/features/rounds/roundsApi";

/** Names that have nominated or started rounds here, for the "who are you" shortcuts. */
export function useKnownNames(): string[] {
  const books = useQuery({ queryKey: BOOKS_KEY, queryFn: fetchBooks, staleTime: 60_000 });
  const rounds = useQuery({ queryKey: ROUNDS_KEY, queryFn: fetchRounds, staleTime: 60_000 });
  const names = new Set<string>();
  for (const b of books.data ?? []) {
    names.add(b.addedBy);
    if (b.nominatedBy) names.add(b.nominatedBy);
  }
  for (const r of rounds.data ?? []) names.add(r.createdBy);
  return [...names].sort((a, b) => a.localeCompare(b));
}
