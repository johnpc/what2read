import { describe, expect, it } from "vitest";
import { fromLocalInput, nextUp, toLocalInput, whenPhrase } from "./nextUp";
import type { Book, Round } from "@shared/types";

const book = (id: string, over: Partial<Book> = {}): Book =>
  ({ id, title: id, finishedBy: [], meetingAt: null, nominatedBy: null, pickedAt: "t", doneAt: null, ...over }) as Book;
const round = (id: string): Round => ({ id, status: "open" }) as Round;

describe("nextUp", () => {
  it("prefers an open vote, then the current read, then readiness", () => {
    expect(nextUp("A", [round("r")], [book("b")], [], null, { r: ["B"] })).toEqual({
      kind: "voting",
      round: round("r"),
      voted: false,
      votedCount: 1,
    });
    expect(nextUp("A", [], [book("b", { finishedBy: ["A", "B"] })], [], null, {})).toMatchObject({
      kind: "reading",
      finished: true,
      finishedCount: 2,
    });
    expect(nextUp("A", [], [], [book("x"), book("y")], book("x"), {})).toEqual({
      kind: "ready",
      nominations: 2,
      mine: book("x"),
    });
    expect(nextUp("A", [], [], [book("x")], null, {})).toEqual({ kind: "empty", mine: null });
  });
  it("phrases dates relative to now and round-trips datetime-local values", () => {
    const now = new Date("2027-01-01T12:00:00");
    expect(whenPhrase("2027-01-01T19:30:00", now)).toMatch(/^today 7:30/);
    expect(whenPhrase("2027-01-03T19:30:00", now)).toMatch(/^Sun 7:30/);
    expect(whenPhrase("2027-02-10T19:30:00", now)).toBe("Feb 10");
    expect(whenPhrase("2026-12-30T19:30:00", now)).toBe("passed Dec 30");
    const iso = fromLocalInput("2027-01-15T19:30")!;
    expect(toLocalInput(iso)).toBe("2027-01-15T19:30");
    expect(toLocalInput(null)).toBe("");
    expect(fromLocalInput("")).toBeNull();
  });
});
