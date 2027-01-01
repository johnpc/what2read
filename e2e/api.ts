// Direct API access for test setup and cleanup, the same way the browser does it.
import { readFileSync } from "node:fs";
import { Amplify } from "aws-amplify";
import { generateClient } from "aws-amplify/data";
import type { Schema } from "../amplify/data/resource";
import type { Book, Round } from "../shared/types";

const outputs = JSON.parse(readFileSync(new URL("../amplify_outputs.json", import.meta.url), "utf8"));
Amplify.configure(outputs);
const client = generateClient<Schema>({ authMode: "identityPool" });

const unwrap = <T>(r: { data?: T | null; errors?: { message: string }[] | null }): T => {
  if (r.errors?.length) throw new Error(r.errors.map((e) => e.message).join("; "));
  return r.data as T;
};

export const api = {
  async listBooks(): Promise<Book[]> {
    return unwrap(await client.queries.listBooks()) as Book[];
  },
  async listRounds(): Promise<Round[]> {
    return unwrap(await client.queries.listRounds()) as Round[];
  },
  /** Lane "vote" lines it up as `me`'s one nomination (the default for tests: rounds need nominations). */
  async nominate(me: string, book: Partial<Book> & { title: string }, lane: "vote" | "bin" = "vote"): Promise<Book> {
    return unwrap(
      await client.mutations.nominateBook({ me, lane, book: JSON.stringify({ authors: [], ...book }) }),
    ) as Book;
  },
  async createRound(
    me: string,
    input: {
      title: string;
      method: "approval" | "ranked" | "points";
      secret: boolean;
      bookIds: string[];
      closesAt?: string;
    },
  ): Promise<string> {
    return unwrap(await client.mutations.createRound({ me, ...input }));
  },
  async castBallot(me: string, roundId: string, payload: unknown): Promise<void> {
    unwrap(await client.mutations.castBallot({ me, roundId, payload: JSON.stringify(payload) }));
  },
  async rateBook(me: string, bookId: string, stars: number | null, note = ""): Promise<void> {
    unwrap(await client.mutations.rateBook({ me, bookId, stars: stars ?? undefined, note }));
  },
  async withdraw(me: string, bookId: string): Promise<void> {
    unwrap(await client.mutations.withdrawBook({ me, bookId }));
  },
  async promote(me: string, bookId: string): Promise<void> {
    unwrap(await client.mutations.promoteBook({ me, bookId }));
  },
  async removeBook(me: string, bookId: string): Promise<void> {
    unwrap(await client.mutations.removeBook({ me, bookId }));
  },
  async unpick(bookId: string): Promise<void> {
    unwrap(await client.mutations.unpickBook({ bookId }));
  },
  async deleteRound(me: string, roundId: string): Promise<void> {
    unwrap(await client.mutations.deleteRound({ me, roundId }));
  },
  async myBallot(me: string, roundId: string): Promise<unknown> {
    const d = unwrap(await client.queries.roundDetail({ me, roundId })) as unknown as {
      ballots: { voter: string; payload: unknown }[];
    };
    const raw = d.ballots.find((b) => b.voter === me)?.payload;
    return typeof raw === "string" ? JSON.parse(raw) : raw;
  },
  async closeRound(roundId: string, winnerBookId: string): Promise<void> {
    unwrap(await client.mutations.closeRound({ roundId, winnerBookId }));
  },
};

/** Remove everything the e2e suite ever created: tagged books (picked ones first go back on the shelf). */
export async function cleanupE2E(tag: string): Promise<void> {
  const [rounds, books] = await Promise.all([api.listRounds(), api.listBooks()]);
  const PLAYERS = new Set(["Alice", "Bob", "Carol", "Dana", "Zed Known", "Mobile Mia"]);
  // Tagged titles, plus the one real Hardcover book the suite nominates (Project Hail Mary) when a player added it.
  const tagged = new Set(
    books.filter((b) => b.title.includes(tag) || (b.hardcoverId !== null && PLAYERS.has(b.addedBy))).map((b) => b.id),
  );
  // Open rounds from the suite: tagged title, or holding a tagged book (a default-titled accident).
  await Promise.all(
    rounds
      .filter((r) => r.status === "open" && (r.title.includes(tag) || r.bookIds.some((id) => tagged.has(id))))
      .map((r) => api.deleteRound(r.createdBy, r.id).catch(() => {})),
  );
  await Promise.all(
    books
      .filter((b) => tagged.has(b.id))
      .map(async (b) => {
        if (b.pickedAt) await api.unpick(b.id).catch(() => {});
        await api.removeBook(b.addedBy, b.id).catch(() => {});
      }),
  );
}
