import { describe, expect, it, vi } from "vitest";

vi.mock("./backend", () => ({ backend: { models: {} } }));

import { QueryClient } from "@tanstack/react-query";
import { applyChange, keysFor } from "./live";

describe("live updates", () => {
  it("maps a change to the caches it invalidates", () => {
    expect(keysFor({ kind: "books" })).toEqual([["books"]]);
    expect(keysFor({ kind: "round", id: "r1" })).toEqual([["rounds", "r1"], ["rounds"], ["books"]]);
    expect(keysFor({ kind: "rounds" })).toEqual([["books"], ["rounds"]]);
    expect(keysFor({})).toEqual([["books"], ["rounds"]]);
  });
  it("invalidates through the query client", () => {
    const qc = new QueryClient();
    const spy = vi.spyOn(qc, "invalidateQueries");
    applyChange(qc, { kind: "round", id: "r1" });
    expect(spy).toHaveBeenCalledTimes(3);
    expect(spy).toHaveBeenCalledWith({ queryKey: ["rounds", "r1"] });
  });
});
