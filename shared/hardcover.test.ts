import { describe, expect, it } from "vitest";
import {
  bestAudioEdition,
  namesByRole,
  parseAudioLengths,
  parseBookDetail,
  parseSearch,
  withAudioLengths,
} from "./hardcover";

const doc = (over: Record<string, unknown>) => ({
  id: "427578",
  title: "Project Hail Mary",
  author_names: ["Andy Weir"],
  image: { url: "https://img/x.jpg" },
  release_year: 2021,
  pages: 476,
  rating: 4.51,
  ratings_count: 10563,
  has_audiobook: true,
  genres: ["Science Fiction", "Space", "Adventure", "Hard Science Fiction", "Sci-fi"],
  ...over,
});
const results = (docs: Record<string, unknown>[]) => ({ hits: docs.map((document) => ({ document })) });

describe("parseSearch", () => {
  it("maps Typesense documents, as object or JSON string", () => {
    const hits = parseSearch(results([doc({})]));
    expect(hits).toEqual([
      {
        hardcoverId: 427578,
        title: "Project Hail Mary",
        authors: ["Andy Weir"],
        coverUrl: "https://img/x.jpg",
        releaseYear: 2021,
        pages: 476,
        rating: 4.51,
        ratingsCount: 10563,
        hasAudiobook: true,
        audioSeconds: null,
        genres: ["Science Fiction", "Space", "Adventure", "Hard Science Fiction"],
      },
    ]);
    expect(parseSearch(JSON.stringify(results([doc({})])))).toHaveLength(1);
  });

  it("drops summaries, compilations, duplicates and junk", () => {
    const hits = parseSearch(
      results([
        doc({}),
        doc({}),
        doc({ id: "687862", title: "SUMMARY AND ANALYSIS OF PROJECT HAIL MARY" }),
        doc({ id: "2247463", title: "Project Hail Mary / Artemis", compilation: true }),
        doc({ id: "x" }),
        doc({ id: "9", title: "" }),
      ]),
    );
    expect(hits.map((h) => h.hardcoverId)).toEqual([427578]);
  });

  it("tolerates garbage", () => {
    expect(parseSearch(null)).toEqual([]);
    expect(parseSearch("not json")).toEqual([]);
    expect(parseSearch({ hits: [{}, { document: null }, { document: [] }] })).toEqual([]);
    expect(
      parseSearch(results([doc({ image: null, author_names: "x", genres: null, pages: "476" })]))[0],
    ).toMatchObject({
      coverUrl: null,
      authors: [],
      genres: [],
      pages: 476,
    });
  });
});

describe("audio lengths", () => {
  const editions = [
    {
      audio_seconds: 58200,
      users_count: 332,
      contributions: [{ author: { name: "Ray Porter" }, contribution: "Narrator" }],
    },
    {
      audio_seconds: 58253,
      users_count: 359,
      contributions: [
        { author: { name: "Andy Weir" }, contribution: "Author" },
        { author: { name: "Ray Porter" }, contribution: "Narrator" },
      ],
    },
    { audio_seconds: null, users_count: 9999 },
    { audio_seconds: 0, users_count: 9999 },
  ];
  it("picks the most popular edition that has a length, with its narrators", () => {
    expect(bestAudioEdition(editions)).toEqual({ audioSeconds: 58253, narrators: ["Ray Porter"] });
    expect(bestAudioEdition([])).toBeNull();
    expect(bestAudioEdition(undefined)).toBeNull();
    expect(bestAudioEdition([{ audio_seconds: null }])).toBeNull();
  });
  it("maps the batch query and enriches hits", () => {
    const lengths = parseAudioLengths([{ id: 427578, editions }, { id: 1, editions: [] }, null]);
    expect([...lengths]).toEqual([[427578, 58253]]);
    const hits = withAudioLengths(parseSearch(results([doc({ has_audiobook: false }), doc({ id: "1" })])), lengths);
    expect(hits[0]).toMatchObject({ audioSeconds: 58253, hasAudiobook: true });
    expect(hits[1]).toMatchObject({ audioSeconds: null });
    expect(parseAudioLengths("x").size).toBe(0);
  });
});

describe("namesByRole", () => {
  it("filters by role, treats blank as author, de-duplicates", () => {
    const list = [
      { author: { name: "A" }, contribution: "Author" },
      { author: { name: "B" }, contribution: null },
      { author: { name: "A" } },
      { author: { name: "N" }, contribution: "Narrator" },
      { author: null, contribution: "Author" },
    ];
    expect(namesByRole(list, /^author$|^$/i)).toEqual(["A", "B"]);
    expect(namesByRole(list, /narrator/i)).toEqual(["N"]);
    expect(namesByRole(null, /x/)).toEqual([]);
  });
});

describe("parseBookDetail", () => {
  const book = {
    id: 427578,
    title: "Project Hail Mary",
    slug: "project-hail-mary",
    pages: 476,
    rating: 4.5,
    ratings_count: 10563,
    release_year: 2021,
    description: "Ryland Grace is the sole survivor",
    image: { url: "https://img/x.jpg" },
    cached_tags: { Genre: [{ tag: "Science Fiction" }, { tag: "Space" }, { tag: null }], Mood: [{ tag: "x" }] },
    contributions: [{ author: { name: "Andy Weir" }, contribution: "Author" }],
    editions: [
      {
        audio_seconds: 58253,
        users_count: 359,
        contributions: [{ author: { name: "Ray Porter" }, contribution: "Narrator" }],
      },
    ],
  };
  it("maps the detail row", () => {
    expect(parseBookDetail(book)).toEqual({
      hardcoverId: 427578,
      title: "Project Hail Mary",
      authors: ["Andy Weir"],
      description: "Ryland Grace is the sole survivor",
      coverUrl: "https://img/x.jpg",
      hardcoverUrl: "https://hardcover.app/books/project-hail-mary",
      releaseYear: 2021,
      pages: 476,
      rating: 4.5,
      ratingsCount: 10563,
      hasAudiobook: true,
      audioSeconds: 58253,
      genres: ["Science Fiction", "Space"],
      narrators: ["Ray Porter"],
    });
  });
  it("handles missing bits", () => {
    expect(parseBookDetail(null)).toBeNull();
    expect(parseBookDetail({ id: 1 })).toBeNull();
    const bare = parseBookDetail({ id: 1, title: "T" });
    expect(bare).toMatchObject({
      hasAudiobook: false,
      audioSeconds: null,
      hardcoverUrl: null,
      genres: [],
      description: "",
    });
    expect(parseBookDetail({ id: 1, title: "T", editions: [{ audio_seconds: null }] })).toMatchObject({
      hasAudiobook: true,
      audioSeconds: null,
    });
  });
});
