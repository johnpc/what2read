import { describe, expect, it } from "vitest";
import { colorFor, initials } from "./avatarColor";

describe("Avatar", () => {
  it("initials from one or two words", () => {
    expect(initials("John")).toBe("JO");
    expect(initials("John Corser")).toBe("JC");
    expect(initials("  ")).toBe("?");
  });
  it("colour is stable per name and case-insensitive", () => {
    expect(colorFor("Alice")).toBe(colorFor("alice"));
    expect(colorFor("Alice")).toMatch(/^#/);
  });
});
