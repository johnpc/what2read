import { useState } from "react";
import { useNavigate } from "react-router";
import type { BookDetail, BookInput, Lane } from "@shared/types";
import { DESCRIPTION_MAX, NOTE_MAX, TITLE_MAX } from "@shared/types";
import { useBooks, useNominateBook } from "./useBooks";
import { useToastStore } from "@/components/toastStore";

export type NominateDraft = {
  title: string;
  authors: string;
  description: string;
  note: string;
};

export function draftFromDetail(d: BookDetail | null): NominateDraft {
  return {
    title: d?.title ?? "",
    authors: d?.authors.join(", ") ?? "",
    description: d?.description ?? "",
    note: "",
  };
}

export const splitAuthors = (s: string): string[] =>
  s
    .split(/[,;]|\band\b|&/)
    .map((a) => a.trim())
    .filter((a) => a.length > 0);

export function toInput(draft: NominateDraft, detail: BookDetail | null): BookInput {
  return {
    hardcoverId: detail?.hardcoverId ?? null,
    title: draft.title.trim().slice(0, TITLE_MAX),
    authors: splitAuthors(draft.authors),
    description: draft.description.trim().slice(0, DESCRIPTION_MAX),
    coverUrl: detail?.coverUrl ?? null,
    hardcoverUrl: detail?.hardcoverUrl ?? null,
    releaseYear: detail?.releaseYear ?? null,
    pages: detail?.pages ?? null,
    rating: detail?.rating ?? null,
    ratingsCount: detail?.ratingsCount ?? null,
    genres: detail?.genres ?? [],
    hasAudiobook: detail?.hasAudiobook ?? false,
    audioSeconds: detail?.audioSeconds ?? null,
    narrators: detail?.narrators ?? [],
    note: draft.note.trim().slice(0, NOTE_MAX),
  };
}

export function validateDraft(draft: NominateDraft): string | null {
  if (draft.title.trim().length === 0) return "Give it a title.";
  return null;
}

export function useNominateForm(detail: BookDetail | null) {
  const navigate = useNavigate();
  const nominate = useNominateBook();
  const { mine } = useBooks();
  const [draft, setDraft] = useState<NominateDraft>(() => draftFromDetail(detail));
  const [error, setError] = useState<string | null>(null);

  // Re-seed when a different book is picked (state derived from a prop, set during render).
  const [seededFrom, setSeededFrom] = useState(detail);
  if (seededFrom !== detail) {
    setSeededFrom(detail);
    setDraft(draftFromDetail(detail));
  }

  const patch = (p: Partial<NominateDraft>): void => setDraft((d) => ({ ...d, ...p }));

  const [confirming, setConfirming] = useState(false);

  const send = async (lane: Lane): Promise<void> => {
    setError(null);
    await nominate.mutateAsync({ book: toInput(draft, detail), lane });
    useToastStore
      .getState()
      .ok(
        lane === "vote"
          ? `Lined up “${draft.title.trim()}” as your nomination`
          : `Added “${draft.title.trim()}” to the suggestion bin`,
      );
    void navigate("/");
  };

  /**
   * `lane` "vote" lines it up as your one nomination; when another book holds the slot, the form
   * shows the swap sheet first (`confirming`) and `confirmSwap` finishes the job.
   */
  const submit = async (lane: Lane): Promise<void> => {
    const problem = validateDraft(draft);
    if (problem) return setError(problem);
    if (lane === "vote" && mine) return setConfirming(true);
    await send(lane);
  };
  const confirmSwap = async (): Promise<void> => {
    setConfirming(false);
    await send("vote");
  };
  const cancelSwap = (): void => setConfirming(false);

  return {
    draft,
    patch,
    mine,
    confirming,
    confirmSwap,
    cancelSwap,
    error: error ?? nominate.error?.message ?? null,
    submit,
    isPending: nominate.isPending,
  };
}
