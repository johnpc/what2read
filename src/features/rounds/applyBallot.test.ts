import { describe, expect, it } from "vitest";
import { applyBallot } from "./useRounds";
import type { RoundDetail } from "@shared/types";

const detail: RoundDetail = {
  round: {
    id: "r",
    title: "t",
    method: "approval",
    status: "open",
    secret: true,
    createdBy: "A",
    bookIds: ["a", "b"],
    winnerBookId: null,
    closesAt: null,
    autoClosed: false,
    createdAt: "",
    closedAt: null,
  },
  bookIds: ["a", "b"],
  ballots: [{ roundId: "r", voter: "A", payload: { approved: ["a"] }, createdAt: "t0", updatedAt: "t0" }],
  voters: [{ voter: "A", updatedAt: "t0" }],
};

describe("applyBallot", () => {
  it("adds a new voter's ballot", () => {
    const next = applyBallot(detail, "B", { approved: ["b"] });
    expect(next.ballots.map((b) => b.voter)).toEqual(["A", "B"]);
    expect(next.voters.map((v) => v.voter)).toEqual(["A", "B"]);
  });
  it("replaces an existing ballot, keeping createdAt", () => {
    const next = applyBallot(detail, "A", { approved: ["a", "b"] });
    expect(next.ballots).toHaveLength(1);
    expect(next.ballots[0]).toMatchObject({ payload: { approved: ["a", "b"] }, createdAt: "t0" });
    expect(next.voters).toHaveLength(1);
  });
});
