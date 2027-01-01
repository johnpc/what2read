import { DynamoDBClient } from "@aws-sdk/client-dynamodb";
import {
  BatchWriteCommand,
  DeleteCommand,
  DynamoDBDocumentClient,
  GetCommand,
  PutCommand,
  QueryCommand,
  ScanCommand,
} from "@aws-sdk/lib-dynamodb";
import type { Ballot, Book, Round } from "../../../shared/types";
import type { Store } from "./store";

const need = (name: string): string => {
  const v = process.env[name];
  if (!v) throw new Error(`${name} is not set`);
  return v;
};

/**
 * Tables are small (a club's worth of books); lists are scans, ballots a query by round. Every
 * read is strongly consistent: live updates make tabs refetch the instant a write is announced,
 * and an eventually-consistent scan can still miss that write (seen in the e2e suite).
 */
export class DynamoStore implements Store {
  private db = DynamoDBDocumentClient.from(new DynamoDBClient({}), {
    marshallOptions: { removeUndefinedValues: true },
  });
  private books = need("BOOKS_TABLE");
  private rounds = need("ROUNDS_TABLE");
  private ballots = need("BALLOTS_TABLE");

  private async scan<T>(TableName: string): Promise<T[]> {
    const out: T[] = [];
    let ExclusiveStartKey: Record<string, unknown> | undefined;
    do {
      const page = await this.db.send(new ScanCommand({ TableName, ExclusiveStartKey, ConsistentRead: true }));
      out.push(...((page.Items ?? []) as T[]));
      ExclusiveStartKey = page.LastEvaluatedKey;
    } while (ExclusiveStartKey);
    return out;
  }

  listBooks = (): Promise<Book[]> => this.scan<Book>(this.books);
  async getBook(id: string): Promise<Book | null> {
    const r = await this.db.send(new GetCommand({ TableName: this.books, Key: { id }, ConsistentRead: true }));
    return (r.Item as Book | undefined) ?? null;
  }
  async putBook(book: Book): Promise<void> {
    await this.db.send(new PutCommand({ TableName: this.books, Item: book }));
  }
  async deleteBook(id: string): Promise<void> {
    await this.db.send(new DeleteCommand({ TableName: this.books, Key: { id } }));
  }

  listRounds = (): Promise<Round[]> => this.scan<Round>(this.rounds);
  async getRound(id: string): Promise<Round | null> {
    const r = await this.db.send(new GetCommand({ TableName: this.rounds, Key: { id }, ConsistentRead: true }));
    return (r.Item as Round | undefined) ?? null;
  }
  async putRound(round: Round): Promise<void> {
    await this.db.send(new PutCommand({ TableName: this.rounds, Item: round }));
  }
  async deleteRound(id: string): Promise<void> {
    await this.db.send(new DeleteCommand({ TableName: this.rounds, Key: { id } }));
  }

  async listBallots(roundId: string): Promise<Ballot[]> {
    const r = await this.db.send(
      new QueryCommand({
        TableName: this.ballots,
        KeyConditionExpression: "roundId = :r",
        ExpressionAttributeValues: { ":r": roundId },
        ConsistentRead: true,
      }),
    );
    return (r.Items ?? []) as Ballot[];
  }
  async putBallot(ballot: Ballot): Promise<void> {
    await this.db.send(new PutCommand({ TableName: this.ballots, Item: ballot }));
  }
  async deleteBallots(roundId: string): Promise<void> {
    const all = await this.listBallots(roundId);
    for (let i = 0; i < all.length; i += 25) {
      await this.db.send(
        new BatchWriteCommand({
          RequestItems: {
            [this.ballots]: all
              .slice(i, i + 25)
              .map((b) => ({ DeleteRequest: { Key: { roundId: b.roundId, voter: b.voter } } })),
          },
        }),
      );
    }
  }
}
