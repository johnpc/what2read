// Where the chosen name lives in the browser, as an external store so React reads it with
// useSyncExternalStore (hydration-safe: the server snapshot is "unknown yet").
import { NAME_MAX } from "@shared/types";

export const ME_STORAGE = "what2read.me";
export const RECENT_STORAGE = "what2read.recent";

/** null = not read yet; "" = nobody chosen on this device. */
export type NameSnapshot = { me: string | null; recent: string[] };

/** Trim, collapse spaces, cap length. "" when nothing usable. */
export function cleanName(raw: string): string {
  return raw.replace(/\s+/g, " ").trim().slice(0, NAME_MAX);
}

/** Most recent first, no duplicates (case-insensitive), at most five. */
export function remember(recent: string[], name: string): string[] {
  const lower = name.toLowerCase();
  return [name, ...recent.filter((n) => n.toLowerCase() !== lower)].slice(0, 5);
}

const SERVER: NameSnapshot = { me: null, recent: [] };
let snapshot: NameSnapshot | null = null;
const listeners = new Set<() => void>();
const emit = (): void => listeners.forEach((l) => l());

function readRecent(): string[] {
  try {
    const v = JSON.parse(localStorage.getItem(RECENT_STORAGE) ?? "[]") as unknown;
    return Array.isArray(v) ? v.filter((x): x is string => typeof x === "string") : [];
  } catch {
    return [];
  }
}

export const nameStore = {
  subscribe(listener: () => void): () => void {
    listeners.add(listener);
    return () => listeners.delete(listener);
  },
  getSnapshot(): NameSnapshot {
    if (!snapshot) snapshot = { me: localStorage.getItem(ME_STORAGE) ?? "", recent: readRecent() };
    return snapshot;
  },
  getServerSnapshot: (): NameSnapshot => SERVER,
  setMe(raw: string): void {
    const name = cleanName(raw);
    if (!name) return;
    const recent = remember(nameStore.getSnapshot().recent, name);
    localStorage.setItem(ME_STORAGE, name);
    localStorage.setItem(RECENT_STORAGE, JSON.stringify(recent));
    snapshot = { me: name, recent };
    emit();
  },
  forget(): void {
    localStorage.removeItem(ME_STORAGE);
    snapshot = { me: "", recent: nameStore.getSnapshot().recent };
    emit();
  },
  /** Tests only. */
  reset(): void {
    snapshot = null;
  },
};
