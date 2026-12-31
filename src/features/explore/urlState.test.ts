import { describe, expect, it } from "vitest";
import { readExploreUrl, writeExploreUrl } from "./urlState";
import { EMPTY_FILTERS } from "./filters";

describe("explore url state", () => {
  it("round-trips section and filters, omitting defaults", () => {
    const form = { ...EMPTY_FILTERS, genre: "Fantasy", minHours: "8", audiobookOnly: true };
    const p = writeExploreUrl("topRated", form);
    expect(p.toString()).toBe("section=topRated&genre=Fantasy&minHours=8&audiobookOnly=1");
    expect(readExploreUrl(p)).toEqual({ section: "topRated", form, q: "" });
    expect(writeExploreUrl("trending", EMPTY_FILTERS, "dune").toString()).toBe("q=dune");
    expect(readExploreUrl(new URLSearchParams("q=dune")).q).toBe("dune");
    expect(writeExploreUrl("trending", EMPTY_FILTERS).toString()).toBe("");
    expect(readExploreUrl(new URLSearchParams("section=bogus&audiobookOnly=0"))).toEqual({
      section: "trending",
      form: EMPTY_FILTERS,
      q: "",
    });
  });
});
