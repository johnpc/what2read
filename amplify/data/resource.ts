import { a, defineData, type ClientSchema } from "@aws-amplify/backend";
import { api } from "../functions/api/resource";
import { hardcover } from "../functions/hardcover/resource";

const open = (allow: Parameters<Parameters<ReturnType<typeof a.query>["authorization"]>[0]>[0]) => [
  allow.guest(),
  allow.authenticated(),
];

/**
 * No models for the app's data: the tables are reached only through the `api` function
 * (backend.ts), which validates every write and hides other people's ballots while a secret round
 * is open. Everything is open to guests, like the site itself; writers name themselves with `me`.
 * The one model, ChangeEvent, carries live updates (written by the api function, read by tabs).
 */
const schema = a
  .schema({
    Book: a.customType({
      id: a.string().required(),
      hardcoverId: a.integer(),
      title: a.string().required(),
      authors: a.string().required().array().required(),
      description: a.string().required(),
      coverUrl: a.string(),
      hardcoverUrl: a.string(),
      releaseYear: a.integer(),
      pages: a.integer(),
      rating: a.float(),
      ratingsCount: a.integer(),
      genres: a.string().required().array().required(),
      hasAudiobook: a.boolean().required(),
      audioSeconds: a.integer(),
      narrators: a.string().required().array().required(),
      note: a.string().required(),
      addedBy: a.string().required(),
      /** Whose one nomination slot this is; null while it sits in the suggestion bin. */
      nominatedBy: a.string(),
      pickedAt: a.string(),
      finishedBy: a.string().required().array().required(),
      doneAt: a.string(),
      meetingAt: a.string(),
      ratings: a.ref("Rating").required().array().required(),
      createdAt: a.string().required(),
    }),

    Rating: a.customType({
      by: a.string().required(),
      stars: a.float().required(),
      note: a.string().required(),
      at: a.string().required(),
    }),

    Round: a.customType({
      id: a.string().required(),
      title: a.string().required(),
      method: a.string().required(),
      status: a.string().required(),
      secret: a.boolean().required(),
      createdBy: a.string().required(),
      bookIds: a.string().required().array().required(),
      winnerBookId: a.string(),
      closesAt: a.string(),
      autoClosed: a.boolean().required(),
      createdAt: a.string().required(),
      closedAt: a.string(),
    }),

    Ballot: a.customType({
      roundId: a.string().required(),
      voter: a.string().required(),
      payload: a.json().required(),
      createdAt: a.string().required(),
      updatedAt: a.string().required(),
    }),

    Voter: a.customType({ voter: a.string().required(), updatedAt: a.string().required() }),

    /** What a write touched, so every open tab can refetch just that: kind "books" | "rounds" | "round". */
    Change: a.customType({ kind: a.string().required(), id: a.string().required() }),

    RoundDetail: a.customType({
      round: a.ref("Round").required(),
      bookIds: a.string().required().array().required(),
      ballots: a.ref("Ballot").required().array().required(),
      voters: a.ref("Voter").required().array().required(),
    }),

    SearchHit: a.customType({
      hardcoverId: a.integer().required(),
      title: a.string().required(),
      authors: a.string().required().array().required(),
      coverUrl: a.string(),
      releaseYear: a.integer(),
      pages: a.integer(),
      rating: a.float(),
      ratingsCount: a.integer(),
      hasAudiobook: a.boolean().required(),
      audioSeconds: a.integer(),
      genres: a.string().required().array().required(),
    }),

    BookDetail: a.customType({
      hardcoverId: a.integer().required(),
      title: a.string().required(),
      authors: a.string().required().array().required(),
      coverUrl: a.string(),
      releaseYear: a.integer(),
      pages: a.integer(),
      rating: a.float(),
      ratingsCount: a.integer(),
      hasAudiobook: a.boolean().required(),
      audioSeconds: a.integer(),
      genres: a.string().required().array().required(),
      description: a.string().required(),
      hardcoverUrl: a.string(),
      narrators: a.string().required().array().required(),
    }),

    // ---- the shelf ----
    listBooks: a.query().returns(a.ref("Book").required().array()).handler(a.handler.function(api)).authorization(open),
    /** lane "vote" = your one nomination (displacing the previous into the bin); "bin" (default) = suggestion. */
    nominateBook: a
      .mutation()
      .arguments({ me: a.string().required(), book: a.json().required(), lane: a.string() })
      .returns(a.ref("Book"))
      .handler(a.handler.function(api))
      .authorization(open),
    promoteBook: a
      .mutation()
      .arguments({ me: a.string().required(), bookId: a.string().required() })
      .returns(a.ref("Book"))
      .handler(a.handler.function(api))
      .authorization(open),
    withdrawBook: a
      .mutation()
      .arguments({ me: a.string().required(), bookId: a.string().required() })
      .returns(a.ref("Book"))
      .handler(a.handler.function(api))
      .authorization(open),
    removeBook: a
      .mutation()
      .arguments({ me: a.string().required(), bookId: a.string().required() })
      .returns(a.ref("Change"))
      .handler(a.handler.function(api))
      .authorization(open),
    markFinished: a
      .mutation()
      .arguments({ me: a.string().required(), bookId: a.string().required(), finished: a.boolean().required() })
      .returns(a.ref("Book"))
      .handler(a.handler.function(api))
      .authorization(open),
    setDone: a
      .mutation()
      .arguments({ bookId: a.string().required(), done: a.boolean().required() })
      .returns(a.ref("Book"))
      .handler(a.handler.function(api))
      .authorization(open),
    setNote: a
      .mutation()
      .arguments({ me: a.string().required(), bookId: a.string().required(), note: a.string() })
      .returns(a.ref("Book"))
      .handler(a.handler.function(api))
      .authorization(open),
    rateBook: a
      .mutation()
      .arguments({ me: a.string().required(), bookId: a.string().required(), stars: a.float(), note: a.string() })
      .returns(a.ref("Book"))
      .handler(a.handler.function(api))
      .authorization(open),
    setMeeting: a
      .mutation()
      .arguments({ bookId: a.string().required(), meetingAt: a.string() })
      .returns(a.ref("Book"))
      .handler(a.handler.function(api))
      .authorization(open),
    unpickBook: a
      .mutation()
      .arguments({ bookId: a.string().required() })
      .returns(a.ref("Change"))
      .handler(a.handler.function(api))
      .authorization(open),

    // ---- rounds ----
    listRounds: a
      .query()
      .returns(a.ref("Round").required().array())
      .handler(a.handler.function(api))
      .authorization(open),
    roundDetail: a
      .query()
      .arguments({ me: a.string().required(), roundId: a.string().required() })
      .returns(a.ref("RoundDetail"))
      .handler(a.handler.function(api))
      .authorization(open),
    createRound: a
      .mutation()
      .arguments({
        me: a.string().required(),
        title: a.string().required(),
        method: a.string().required(),
        secret: a.boolean().required(),
        bookIds: a.string().required().array().required(),
        closesAt: a.string(),
      })
      .returns(a.string())
      .handler(a.handler.function(api))
      .authorization(open),
    castBallot: a
      .mutation()
      .arguments({ me: a.string().required(), roundId: a.string().required(), payload: a.json().required() })
      .returns(a.ref("Change"))
      .handler(a.handler.function(api))
      .authorization(open),
    closeRound: a
      .mutation()
      .arguments({ roundId: a.string().required(), winnerBookId: a.string().required() })
      .returns(a.ref("Change"))
      .handler(a.handler.function(api))
      .authorization(open),
    deleteRound: a
      .mutation()
      .arguments({ me: a.string().required(), roundId: a.string().required() })
      .returns(a.ref("Change"))
      .handler(a.handler.function(api))
      .authorization(open),

    /**
     * Live updates: the api function writes one row per mutation and every open tab subscribes to
     * onCreate. Guests may only read; JS-resolver subscriptions aren't allowed with guest auth.
     */
    ChangeEvent: a
      .model({ kind: a.string().required(), targetId: a.string().required() })
      .authorization((allow) => [allow.guest().to(["read"]), allow.authenticated().to(["read"])]),

    // ---- Hardcover ----
    searchBooks: a
      .query()
      .arguments({ q: a.string().required() })
      .returns(a.ref("SearchHit").required().array())
      .handler(a.handler.function(hardcover))
      .authorization(open),
    bookDetail: a
      .query()
      .arguments({ hardcoverId: a.integer().required() })
      .returns(a.ref("BookDetail"))
      .handler(a.handler.function(hardcover))
      .authorization(open),
    /**
     * Explore: a curated section (trending | new | hot | mostRead | mostRated | topRated) filtered by
     * genre, audiobook length (hours), pages and year. Results are SearchHits with audio length.
     */
    exploreBooks: a
      .query()
      .arguments({
        section: a.string().required(),
        genre: a.string(),
        minHours: a.float(),
        maxHours: a.float(),
        minPages: a.integer(),
        maxPages: a.integer(),
        yearFrom: a.integer(),
        audiobookOnly: a.boolean(),
      })
      .returns(a.ref("SearchHit").required().array())
      .handler(a.handler.function(hardcover))
      .authorization(open),
  })
  // The api function writes ChangeEvent rows (functions/api/publish.ts).
  .authorization((allow) => [allow.resource(api)]);

export type Schema = ClientSchema<typeof schema>;

export const data = defineData({
  schema,
  authorizationModes: { defaultAuthorizationMode: "identityPool" },
});
