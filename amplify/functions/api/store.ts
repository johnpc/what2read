import type { Ballot, Book, Round } from "../../../shared/types";

/** The three tables, as the operations see them. Dynamo in production, a Map in tests. */
export interface Store {
  listBooks(): Promise<Book[]>;
  getBook(id: string): Promise<Book | null>;
  putBook(book: Book): Promise<void>;
  deleteBook(id: string): Promise<void>;
  listRounds(): Promise<Round[]>;
  getRound(id: string): Promise<Round | null>;
  putRound(round: Round): Promise<void>;
  deleteRound(id: string): Promise<void>;
  listBallots(roundId: string): Promise<Ballot[]>;
  putBallot(ballot: Ballot): Promise<void>;
  deleteBallots(roundId: string): Promise<void>;
}

export class MemoryStore implements Store {
  books = new Map<string, Book>();
  rounds = new Map<string, Round>();
  ballots = new Map<string, Ballot>();
  private key = (roundId: string, voter: string): string => `${roundId}\u0000${voter}`;

  async listBooks(): Promise<Book[]> {
    return [...this.books.values()];
  }
  async getBook(id: string): Promise<Book | null> {
    return this.books.get(id) ?? null;
  }
  async putBook(book: Book): Promise<void> {
    this.books.set(book.id, book);
  }
  async deleteBook(id: string): Promise<void> {
    this.books.delete(id);
  }
  async listRounds(): Promise<Round[]> {
    return [...this.rounds.values()];
  }
  async getRound(id: string): Promise<Round | null> {
    return this.rounds.get(id) ?? null;
  }
  async putRound(round: Round): Promise<void> {
    this.rounds.set(round.id, round);
  }
  async deleteRound(id: string): Promise<void> {
    this.rounds.delete(id);
  }
  async listBallots(roundId: string): Promise<Ballot[]> {
    return [...this.ballots.values()].filter((b) => b.roundId === roundId);
  }
  async putBallot(ballot: Ballot): Promise<void> {
    this.ballots.set(this.key(ballot.roundId, ballot.voter), ballot);
  }
  async deleteBallots(roundId: string): Promise<void> {
    for (const b of await this.listBallots(roundId)) this.ballots.delete(this.key(roundId, b.voter));
  }
}
