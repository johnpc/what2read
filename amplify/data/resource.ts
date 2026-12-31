import { a, defineData, type ClientSchema } from "@aws-amplify/backend";
import { api } from "../functions/api/resource";
import { hardcover } from "../functions/hardcover/resource";

/**
 * No models: the tables are reached only through the `api` function (backend.ts), which validates
 * every write and hides other people's ballots while a secret round is open. Everything is open to
 * guests, like the site itself; writers name themselves with `me`.
 */
const schema = a.schema({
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
    nominatedBy: a.string().required(),
    pickedAt: a.string(),
    createdAt: a.string().required(),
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
  listBooks: a
    .query()
    .returns(a.ref("Book").required().array())
    .handler(a.handler.function(api))
    .authorization((allow) => [allow.guest(), allow.authenticated()]),
  nominateBook: a
    .mutation()
    .arguments({ me: a.string().required(), book: a.json().required() })
    .returns(a.ref("Book"))
    .handler(a.handler.function(api))
    .authorization((allow) => [allow.guest(), allow.authenticated()]),
  removeBook: a
    .mutation()
    .arguments({ me: a.string().required(), bookId: a.string().required() })
    .returns(a.boolean())
    .handler(a.handler.function(api))
    .authorization((allow) => [allow.guest(), allow.authenticated()]),
  unpickBook: a
    .mutation()
    .arguments({ bookId: a.string().required() })
    .returns(a.boolean())
    .handler(a.handler.function(api))
    .authorization((allow) => [allow.guest(), allow.authenticated()]),

  // ---- rounds ----
  listRounds: a
    .query()
    .returns(a.ref("Round").required().array())
    .handler(a.handler.function(api))
    .authorization((allow) => [allow.guest(), allow.authenticated()]),
  roundDetail: a
    .query()
    .arguments({ me: a.string().required(), roundId: a.string().required() })
    .returns(a.ref("RoundDetail"))
    .handler(a.handler.function(api))
    .authorization((allow) => [allow.guest(), allow.authenticated()]),
  createRound: a
    .mutation()
    .arguments({
      me: a.string().required(),
      title: a.string().required(),
      method: a.string().required(),
      secret: a.boolean().required(),
      bookIds: a.string().required().array().required(),
    })
    .returns(a.string())
    .handler(a.handler.function(api))
    .authorization((allow) => [allow.guest(), allow.authenticated()]),
  castBallot: a
    .mutation()
    .arguments({ me: a.string().required(), roundId: a.string().required(), payload: a.json().required() })
    .returns(a.boolean())
    .handler(a.handler.function(api))
    .authorization((allow) => [allow.guest(), allow.authenticated()]),
  closeRound: a
    .mutation()
    .arguments({ roundId: a.string().required(), winnerBookId: a.string().required() })
    .returns(a.boolean())
    .handler(a.handler.function(api))
    .authorization((allow) => [allow.guest(), allow.authenticated()]),
  deleteRound: a
    .mutation()
    .arguments({ me: a.string().required(), roundId: a.string().required() })
    .returns(a.boolean())
    .handler(a.handler.function(api))
    .authorization((allow) => [allow.guest(), allow.authenticated()]),

  // ---- Hardcover ----
  searchBooks: a
    .query()
    .arguments({ q: a.string().required() })
    .returns(a.ref("SearchHit").required().array())
    .handler(a.handler.function(hardcover))
    .authorization((allow) => [allow.guest(), allow.authenticated()]),
  bookDetail: a
    .query()
    .arguments({ hardcoverId: a.integer().required() })
    .returns(a.ref("BookDetail"))
    .handler(a.handler.function(hardcover))
    .authorization((allow) => [allow.guest(), allow.authenticated()]),
});

export type Schema = ClientSchema<typeof schema>;

export const data = defineData({
  schema,
  authorizationModes: { defaultAuthorizationMode: "identityPool" },
});
