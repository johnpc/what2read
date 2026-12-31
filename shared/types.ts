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
  nominatedBy: string;
  /** Set when a round closed with this book as the winner. */
  pickedAt: string | null;
  createdAt: string;
};

/** What nominateBook accepts; the nominator comes from the caller's chosen name. */
export type BookInput = Omit<Book, "id" | "nominatedBy" | "pickedAt" | "createdAt">;

export type Round = {
  id: string;
  title: string;
  method: VotingMethod;
  status: RoundStatus;
  secret: boolean;
  createdBy: string;
  bookIds: string[];
  winnerBookId: string | null;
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
