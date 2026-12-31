import { useState } from "react";
import { useName } from "./useName";
import { useKnownNames } from "./useKnownNames";
import { cleanName } from "./nameStore";
import { NAME_MAX } from "@shared/types";

export function WhoAreYou() {
  const { setMe, recent } = useName();
  const known = useKnownNames();
  const [draft, setDraft] = useState("");
  const names = [...new Set([...recent, ...known])].slice(0, 12);
  const ok = cleanName(draft).length > 0;
  return (
    <div className="mx-auto mt-10 max-w-md card p-6">
      <h1 className="text-2xl font-bold">Who are you?</h1>
      <p className="mt-1 text-sm text-muted">
        Type your name once; it&apos;s remembered on this device. Honour system.
      </p>
      <form
        className="mt-5 flex gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          if (ok) setMe(draft);
        }}
      >
        <input
          className="input text-lg"
          placeholder="Your name"
          value={draft}
          maxLength={NAME_MAX}
          autoFocus
          autoComplete="name"
          onChange={(e) => setDraft(e.target.value)}
          aria-label="Your name"
        />
        <button type="submit" className="btn-primary" disabled={!ok}>
          That&apos;s me
        </button>
      </form>
      {names.length > 0 && (
        <div className="mt-5">
          <p className="mb-2 text-xs text-muted">Or tap a name that&apos;s been here before</p>
          <div className="flex flex-wrap gap-2">
            {names.map((n) => (
              <button key={n} className="btn-ghost" onClick={() => setMe(n)}>
                {n}
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
