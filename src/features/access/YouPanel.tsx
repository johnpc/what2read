import { useState } from "react";
import { useName } from "./useName";
import { cleanName } from "./nameStore";
import { NAME_MAX } from "@shared/types";
import { THEMES, useTheme } from "@/lib/theme";
import { Avatar } from "@/components/Avatar";

/** The "who am I" page: switch name, copy the link, or forget this device. */
export function YouPanel() {
  const { me, recent, setMe, forget } = useName();
  const [draft, setDraft] = useState("");
  const [copied, setCopied] = useState(false);
  const [theme, setTheme] = useTheme();
  const link = window.location.origin;
  return (
    <div className="mx-auto flex max-w-md flex-col gap-5">
      <h1 className="text-3xl font-bold">You</h1>
      <div className="card flex flex-col gap-3 p-5">
        <p className="text-sm text-muted">Voting as</p>
        <p className="flex items-center gap-3 text-2xl font-bold">
          {me && <Avatar name={me} size={36} />}
          {me}
        </p>
        <form
          className="flex gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            if (cleanName(draft)) {
              setMe(draft);
              setDraft("");
            }
          }}
        >
          <input
            className="input"
            placeholder="Switch to another name"
            value={draft}
            maxLength={NAME_MAX}
            onChange={(e) => setDraft(e.target.value)}
            aria-label="Another name"
          />
          <button type="submit" className="btn-ghost" disabled={!cleanName(draft)}>
            Switch
          </button>
        </form>
        {recent.filter((n) => n !== me).length > 0 && (
          <div className="flex flex-wrap gap-2">
            {recent
              .filter((n) => n !== me)
              .map((n) => (
                <button key={n} className="btn-ghost" onClick={() => setMe(n)}>
                  {n}
                </button>
              ))}
          </div>
        )}
      </div>
      <div className="card flex flex-col gap-3 p-5">
        <p className="text-sm text-muted">Invite link</p>
        <code className="break-all rounded-lg bg-ink p-2 text-xs">{link}</code>
        <button
          className="btn-ghost self-start"
          onClick={() => {
            void navigator.clipboard.writeText(link).then(() => setCopied(true));
          }}
        >
          {copied ? "Copied" : "Copy link"}
        </button>
      </div>
      <div className="card flex flex-col gap-3 p-5">
        <p className="text-sm text-muted">Look</p>
        <div className="grid grid-cols-3 gap-2" role="radiogroup" aria-label="Theme">
          {THEMES.map((t) => (
            <button
              key={t.id}
              type="button"
              role="radio"
              aria-checked={theme === t.id}
              className={`flex flex-col items-start rounded-xl border p-3 text-left text-sm ${
                theme === t.id ? "border-accent bg-accent/10" : "border-line bg-panel-2 hover:border-muted"
              }`}
              onClick={() => setTheme(t.id)}
            >
              <span className="font-semibold">{t.name}</span>
              <span className="text-xs text-muted">{t.blurb}</span>
            </button>
          ))}
        </div>
      </div>
      <button className="btn-danger self-start" onClick={forget}>
        Forget this device
      </button>
    </div>
  );
}
