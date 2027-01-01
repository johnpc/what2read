import type { Book, Round } from "@shared/types";

export type NextUp =
  | { kind: "reading"; book: Book; finished: boolean; finishedCount: number; meetingAt: string | null }
  | { kind: "voting"; round: Round; voted: boolean; votedCount: number }
  | { kind: "ready"; nominations: number; mine: Book | null }
  | { kind: "empty"; mine: Book | null };

/**
 * The one sentence the home page leads with: what the club is doing and what you should do.
 * Priority: an open vote (you may still need to vote) → a book being read → the next vote's shape.
 */
export function nextUp(
  me: string,
  open: Round[],
  reading: Book[],
  nominations: Book[],
  mine: Book | null,
  votersByRound: Record<string, string[]>,
): NextUp {
  const round = open[0];
  if (round) {
    const voters = votersByRound[round.id] ?? [];
    return { kind: "voting", round, voted: voters.includes(me), votedCount: voters.length };
  }
  const book = reading[0];
  if (book) {
    return {
      kind: "reading",
      book,
      finished: book.finishedBy.includes(me),
      finishedCount: book.finishedBy.length,
      meetingAt: book.meetingAt,
    };
  }
  if (nominations.length >= 2) return { kind: "ready", nominations: nominations.length, mine };
  return { kind: "empty", mine };
}

/** Relative day phrase for deadlines and meetings: "today 7:30 PM", "Fri 7:30 PM", "Feb 10". */
export function whenPhrase(iso: string, now = new Date()): string {
  const d = new Date(iso);
  const ms = d.getTime() - now.getTime();
  const days = Math.round(ms / 86_400_000);
  const time = d.toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" });
  if (ms < 0) return `passed ${d.toLocaleDateString("en-US", { month: "short", day: "numeric" })}`;
  if (d.toDateString() === now.toDateString()) return `today ${time}`;
  if (days <= 6) return `${d.toLocaleDateString("en-US", { weekday: "short" })} ${time}`;
  return d.toLocaleDateString("en-US", { month: "short", day: "numeric" });
}

/** For <input type="datetime-local">: local wall-clock without seconds. */
export function toLocalInput(iso: string | null): string {
  if (!iso) return "";
  const d = new Date(iso);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}
export const fromLocalInput = (v: string): string | null => (v ? new Date(v).toISOString() : null);
