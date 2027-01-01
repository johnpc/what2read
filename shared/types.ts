// Shapes shared by the Lambda functions (amplify/functions) and the browser (src). The backend's
// custom types in amplify/data/resource.ts mirror these; the Lambda is what guarantees them.

export type VotingMethod = "approval" | "ranked" | "points";
export type RoundStatus = "open" | "closed";

export type Book = {
  id: string;
  hardcoverId: number | null;
  title: string;
  authors: string[];
  description: string;
  coverUrl: string | null;
  hardcoverUrl: string | null;
  releaseYear: number | null;
  pages: number | null;
  rating: number | null;
  ratingsCount: number | null;
  genres: string[];
  hasAudiobook: boolean;
  /** Length of the most popular audiobook edition, when Hardcover knows one. */
  audioSeconds: number | null;
  narrators: string[];
  note: string;
  /** Who put it on the shelf (suggestion bin or straight into the vote). */
  addedBy: string;
  /**
   * Whose one nomination slot this book occupies, or null while it sits in the suggestion bin.
   * Each person lines up at most one book for the next vote.
   */
  nominatedBy: string | null;
  /** Set when a round closed with this book as the winner: the club is reading it. */
  pickedAt: string | null;
  /** People who have finished it (while it's the current read). */
  finishedBy: string[];
  /** Set when the club marks the read done; it then moves to the Read history. */
  doneAt: string | null;
  /** When the club meets to discuss it, if a date was set. */
  meetingAt: string | null;
  /** One rating per person, for books the club picked. */
  ratings: Rating[];
  createdAt: string;
};

/** `stars` is 0.5–5 in half steps. */
export type Rating = { by: string; stars: number; note: string; at: string };
export const RATING_NOTE_MAX = 200;

/** What nominateBook accepts; who added it comes from the caller's chosen name. */
export type BookInput = Omit<
  Book,
  "id" | "addedBy" | "nominatedBy" | "pickedAt" | "finishedBy" | "doneAt" | "meetingAt" | "ratings" | "createdAt"
>;

/** Where a new book goes: lined up as your one nomination, or into the suggestion bin. */
export type Lane = "vote" | "bin";

export type Round = {
  id: string;
  title: string;
  method: VotingMethod;
  status: RoundStatus;
  secret: boolean;
  createdBy: string;
  bookIds: string[];
  winnerBookId: string | null;
  /** Optional deadline; once passed, the next read auto-closes the round to the leader. */
  closesAt: string | null;
  autoClosed: boolean;
  createdAt: string;
  closedAt: string | null;
};

export type BallotPayload = { approved: string[] } | { ranking: string[] } | { points: Record<string, number> };

export type Ballot = {
  roundId: string;
  voter: string;
  payload: BallotPayload;
  createdAt: string;
  updatedAt: string;
};

export type Voter = { voter: string; updatedAt: string };

export type RoundDetail = {
  round: Round;
  bookIds: string[];
  /** Others' ballots only once the round is closed or was never secret. */
  ballots: Ballot[];
  voters: Voter[];
};

/** A Hardcover search result, enriched with the audiobook length when there is one. */
export type SearchHit = {
  hardcoverId: number;
  title: string;
  authors: string[];
  coverUrl: string | null;
  releaseYear: number | null;
  pages: number | null;
  rating: number | null;
  ratingsCount: number | null;
  hasAudiobook: boolean;
  audioSeconds: number | null;
  genres: string[];
};

export type BookDetail = SearchHit & {
  description: string;
  hardcoverUrl: string | null;
  narrators: string[];
};

export const NAME_MAX = 40;
export const TITLE_MAX = 200;
export const NOTE_MAX = 500;
export const DESCRIPTION_MAX = 2000;
export const ROUND_TITLE_MAX = 80;
export const POINTS_BUDGET = 10;
export const METHODS_LIST: VotingMethod[] = ["approval", "ranked", "points"];
