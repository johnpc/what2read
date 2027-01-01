import { beforeEach, describe, expect, it } from "vitest";
import { applyTheme, readTheme, setTheme } from "./theme";

describe("theme", () => {
  beforeEach(() => {
    localStorage.clear();
    // jsdom has no real media queries: pretend the system prefers dark.
    Object.defineProperty(window, "matchMedia", {
      configurable: true,
      value: (q: string) => ({ matches: false, media: q }),
    });
  });
  it("defaults from the system (dark in jsdom), persists a choice, and marks the document", () => {
    expect(readTheme()).toBe("dark");
    setTheme("light");
    expect(readTheme()).toBe("light");
    expect(document.documentElement.dataset.theme).toBe("light");
    applyTheme("dark");
    expect(document.documentElement.dataset.theme).toBe("dark");
    localStorage.setItem("what2read.theme", "junk");
    expect(readTheme()).toBe("dark");
    setTheme("slime");
    expect(readTheme()).toBe("slime");
    expect(document.documentElement.dataset.theme).toBe("slime");
  });
});
