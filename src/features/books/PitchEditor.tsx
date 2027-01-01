import { useState } from "react";
import type { Book } from "@shared/types";
import { NOTE_MAX } from "@shared/types";
import { useSetNote } from "./useBooks";

/** Whoever added a book can write (or change) its one-line pitch right on the card. */
export function PitchEditor({ book, me }: { book: Book; me: string }) {
  const setNote = useSetNote();
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(book.note);
  if (book.addedBy !== me) return null;
  if (!editing)
    return (
      <button type="button" className="text-xs text-muted underline hover:text-fg" onClick={() => setEditing(true)}>
        {book.note ? "Edit pitch" : "Add a pitch"}
      </button>
    );
  return (
    <form
      className="flex w-full gap-2"
      onSubmit={(e) => {
        e.preventDefault();
        setNote.mutate({ bookId: book.id, note: draft.trim() });
        setEditing(false);
      }}
    >
      <input
        className="input py-1 text-sm"
        value={draft}
        maxLength={NOTE_MAX}
        onChange={(e) => setDraft(e.target.value)}
        placeholder="Why this one? One sentence."
        aria-label="Pitch"
        autoFocus
      />
      <button type="submit" className="btn-ghost px-3 py-1 text-xs">
        Save
      </button>
    </form>
  );
}
