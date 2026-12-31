import { isSection, type Section } from "@shared/explore";
import { EMPTY_FILTERS, type FilterForm } from "./filters";

const KEYS: (keyof FilterForm)[] = [
  "genre",
  "minHours",
  "maxHours",
  "minPages",
  "maxPages",
  "yearFrom",
  "audiobookOnly",
];

/** Section + filters live in the URL, so Back from the nomination form (or a shared link) restores them. */
export function readExploreUrl(params: URLSearchParams): { section: Section; form: FilterForm; q: string } {
  const s = params.get("section");
  const form: FilterForm = { ...EMPTY_FILTERS };
  for (const k of KEYS) {
    const v = params.get(k);
    if (v === null) continue;
    if (k === "audiobookOnly") form.audiobookOnly = v === "1";
    else form[k] = v;
  }
  return { section: isSection(s) ? s : "trending", form, q: params.get("q") ?? "" };
}

export function writeExploreUrl(section: Section, form: FilterForm, q = ""): URLSearchParams {
  const p = new URLSearchParams();
  if (q.trim()) p.set("q", q);
  if (section !== "trending") p.set("section", section);
  for (const k of KEYS) {
    const v = form[k];
    if (k === "audiobookOnly") {
      if (v === true) p.set(k, "1");
    } else if (typeof v === "string" && v.trim() !== "") p.set(k, v);
  }
  return p;
}
