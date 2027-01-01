import { useSyncExternalStore } from "react";

const KEY = "what2read.seen-intro";
const listeners = new Set<() => void>();
const read = (): boolean => localStorage.getItem(KEY) === "1";

/** Three lines the first time a new name lands on Now. Dismissed once per device. */
export function FirstRun() {
  const seen = useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    read,
    () => true,
  );
  if (seen) return null;
  return (
    <div className="card flex flex-col gap-2 border-accent-2/40 p-4 text-sm" data-testid="first-run">
      <p className="font-semibold">How this works</p>
      <ol className="list-decimal space-y-1 pl-5 text-muted">
        <li>Everyone lines up one book for the next vote. Extra ideas go in the suggestion bin.</li>
        <li>Someone starts a vote over the lined-up books; pick a method, secret or open, optional deadline.</li>
        <li>The winner becomes what we&apos;re reading. Mark it finished, set a meeting, then the next vote.</li>
      </ol>
      <button
        type="button"
        className="btn-ghost self-end px-3 py-1 text-xs"
        onClick={() => {
          localStorage.setItem(KEY, "1");
          listeners.forEach((l) => l());
        }}
      >
        Got it
      </button>
    </div>
  );
}
