import { beforeEach, describe, expect, it } from "vitest";
import { cleanName, ME_STORAGE, nameStore, RECENT_STORAGE, remember } from "./nameStore";

describe("nameStore", () => {
  beforeEach(() => {
    localStorage.clear();
    nameStore.reset();
  });

  it("cleans names", () => {
    expect(cleanName("  John   Corser ")).toBe("John Corser");
    expect(cleanName("   ")).toBe("");
    expect(cleanName("J".repeat(60))).toHaveLength(40);
  });

  it("remembers recent names, newest first, no case-duplicates, max five", () => {
    expect(remember(["a", "b"], "c")).toEqual(["c", "a", "b"]);
    expect(remember(["a", "B"], "b")).toEqual(["b", "a"]);
    expect(remember(["1", "2", "3", "4", "5"], "6")).toHaveLength(5);
  });

  it("persists the chosen name and the recent list", () => {
    expect(nameStore.getSnapshot()).toEqual({ me: "", recent: [] });
    nameStore.setMe(" Yeon ");
    expect(nameStore.getSnapshot().me).toBe("Yeon");
    expect(localStorage.getItem(ME_STORAGE)).toBe("Yeon");
    expect(JSON.parse(localStorage.getItem(RECENT_STORAGE)!)).toEqual(["Yeon"]);
    nameStore.setMe("");
    expect(nameStore.getSnapshot().me).toBe("Yeon");
    nameStore.forget();
    expect(nameStore.getSnapshot()).toEqual({ me: "", recent: ["Yeon"] });
  });

  it("notifies subscribers and survives bad storage", () => {
    localStorage.setItem(RECENT_STORAGE, "{not json");
    let calls = 0;
    const off = nameStore.subscribe(() => calls++);
    nameStore.setMe("A");
    off();
    nameStore.setMe("B");
    expect(calls).toBe(1);
    expect(nameStore.getServerSnapshot()).toEqual({ me: null, recent: [] });
  });
});
