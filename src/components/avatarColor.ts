/** Initials in a colour that is the same for a name everywhere in the app. */
const PALETTE = ["#f6b56b", "#8fd3c4", "#c9a7ff", "#ff9ab5", "#9ad0ff", "#c7e07a", "#ffb78a", "#a7e3ff"];

export function colorFor(name: string): string {
  let h = 0;
  for (const ch of name.toLowerCase()) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return PALETTE[h % PALETTE.length]!;
}

export function initials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  const a = parts[0]?.[0] ?? "?";
  const b = parts.length > 1 ? (parts.at(-1)?.[0] ?? "") : (parts[0]?.[1] ?? "");
  return (a + b).toUpperCase();
}
