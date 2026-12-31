import { useState } from "react";
import { useNavigate } from "react-router";
import type { VotingMethod } from "@shared/types";
import { useCreateRound } from "./useRounds";
import { useBooks } from "@/features/books/useBooks";

export function defaultTitle(now: Date = new Date()): string {
  return `Next read · ${now.toLocaleDateString("en-US", { month: "short", day: "numeric" })}`;
}

export function useNewRoundForm() {
  const navigate = useNavigate();
  const { nominations: shelf, isLoading, isError, refetch } = useBooks();
  const create = useCreateRound();
  const [title, setTitle] = useState(() => defaultTitle());
  const [method, setMethod] = useState<VotingMethod>("ranked");
  const [secret, setSecret] = useState(true);
  const [picked, setPicked] = useState<Set<string> | null>(null); // null = "every nomination"
  const selected = picked ?? new Set(shelf.map((b) => b.id));

  const toggle = (id: string): void => {
    const next = new Set(selected);
    if (next.has(id)) next.delete(id);
    else next.add(id);
    setPicked(next);
  };

  const canSubmit = title.trim().length > 0 && selected.size >= 2 && !create.isPending;

  const submit = async (): Promise<void> => {
    if (!canSubmit) return;
    const id = await create.mutateAsync({ title: title.trim(), method, secret, bookIds: [...selected] });
    void navigate(`/rounds/${id}`);
  };

  return {
    shelf,
    isLoading,
    isError,
    refetch,
    title,
    setTitle,
    method,
    setMethod,
    secret,
    setSecret,
    selected,
    toggle,
    canSubmit,
    submit,
    error: create.error?.message ?? null,
  };
}
