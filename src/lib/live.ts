import { useEffect } from "react";
import { useQueryClient, type QueryClient } from "@tanstack/react-query";
import { Hub } from "aws-amplify/utils";
import { CONNECTION_STATE_CHANGE, ConnectionState } from "aws-amplify/data";
import { backend } from "./backend";
import { BOOKS_KEY } from "@/features/books/booksApi";
import { ROUNDS_KEY, roundKey } from "@/features/rounds/roundsApi";

type Change = { kind?: string | null; id?: string | null };

/** Which caches a change invalidates. Exported for tests. */
export function keysFor(change: Change): readonly (readonly string[])[] {
  if (change.kind === "books") return [BOOKS_KEY];
  // A round changing can also move a book on or off the shelf (close / delete).
  if (change.kind === "round" && change.id) return [roundKey(change.id), ROUNDS_KEY, BOOKS_KEY];
  return [BOOKS_KEY, ROUNDS_KEY];
}

export function applyChange(qc: QueryClient, change: Change): void {
  for (const key of keysFor(change)) void qc.invalidateQueries({ queryKey: key });
}

/**
 * Live updates: the api function records every mutation as a ChangeEvent; this subscribes to new
 * ones over AppSync's WebSocket and refetches the affected queries at once. Polling stays as a
 * safety net; after a reconnect everything refetches because events may have been missed.
 */
export function useLiveUpdates(): void {
  const qc = useQueryClient();
  useEffect(() => {
    const sub = backend.models.ChangeEvent.onCreate().subscribe({
      next: (ev) => applyChange(qc, { kind: ev.kind, id: ev.targetId }),
      error: (e: unknown) => console.warn("live updates", e),
    });
    let wasDown = false;
    const stop = Hub.listen("api", ({ payload }) => {
      if (payload.event !== CONNECTION_STATE_CHANGE) return;
      const state = (payload.data as { connectionState: ConnectionState }).connectionState;
      if (state === ConnectionState.Connected && wasDown) void qc.invalidateQueries();
      wasDown = state !== ConnectionState.Connected;
    });
    return () => {
      sub.unsubscribe();
      stop();
    };
  }, [qc]);
}
