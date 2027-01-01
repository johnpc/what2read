import { useSyncExternalStore } from "react";

export type Theme = "dark" | "light" | "slime";
export const THEMES: { id: Theme; name: string; blurb: string }[] = [
  { id: "dark", name: "Dark", blurb: "Ink and amber." },
  { id: "light", name: "Light paper", blurb: "Warm paper, easy on the eyes." },
  { id: "slime", name: "Slime", blurb: "Orange, green goo, zero dignity." },
];
const KEY = "what2read.theme";
const listeners = new Set<() => void>();

function systemTheme(): Theme {
  return typeof matchMedia !== "undefined" && matchMedia("(prefers-color-scheme: light)").matches ? "light" : "dark";
}

export function readTheme(): Theme {
  const saved = typeof localStorage !== "undefined" ? localStorage.getItem(KEY) : null;
  return saved === "light" || saved === "dark" || saved === "slime" ? saved : systemTheme();
}

export function applyTheme(theme: Theme): void {
  document.documentElement.dataset.theme = theme;
  document
    .querySelector('meta[name="theme-color"]')
    ?.setAttribute("content", theme === "light" ? "#f6f1e8" : "#120d0a");
}

export function setTheme(theme: Theme): void {
  localStorage.setItem(KEY, theme);
  applyTheme(theme);
  listeners.forEach((l) => l());
}

export function useTheme(): [Theme, (t: Theme) => void] {
  const theme = useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    readTheme,
    () => "dark" as Theme,
  );
  return [theme, setTheme];
}
