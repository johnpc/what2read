import { describe, expect, it } from "vitest";
import { participants } from "./participants";
import type { Book, RoundDetail } from "@shared/types";

describe("participants", () => {
  it("is the nominators of the round's books plus anyone who voted, sorted", () => {
    const books = new Map<string, Book>([
      ["a", { id: "a", nominatedBy: "Zed" } as Book],
      ["b", { id: "b", nominatedBy: "Amy" } as Book],
      ["c", { id: "c", nominatedBy: null } as Book],
    ]);
    const detail = { bookIds: ["a", "b", "c"], voters: [{ voter: "Bob", updatedAt: "" }] } as RoundDetail;
    expect(participants(detail, books)).toEqual(["Amy", "Bob", "Zed"]);
  });
});
