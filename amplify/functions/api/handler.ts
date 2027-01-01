import { DynamoStore } from "./dynamo";
import { makeOps } from "./ops";
import { publish } from "./publish";

/** Amplify's function resolver puts fieldName at the top level; plain AppSync puts it under info. */
type Event = { fieldName?: string; info?: { fieldName?: string }; arguments?: Record<string, unknown> };

let ops: ReturnType<typeof makeOps> | undefined;

/** Answer for the write mutations, and the event every open tab receives (publish.ts). */
const change = async (kind: "books" | "rounds" | "round", id: unknown) => {
  await publish(kind, String(id));
  return { kind, id: String(id) };
};

/** One function, every query and mutation: AppSync says which in `info.fieldName`. */
export const handler = async (event: Event): Promise<unknown> => {
  ops ??= makeOps({ store: new DynamoStore() });
  const a = event.arguments ?? {};
  const field = event.fieldName ?? event.info?.fieldName;
  switch (field) {
    case "listBooks":
      return ops.listBooks();
    case "nominateBook": {
      const book = await ops.nominateBook(a.me, a.book, a.lane);
      await publish("books", book.id);
      return book;
    }
    case "promoteBook": {
      const book = await ops.promoteBook(a.me, a.bookId);
      await publish("books", book.id);
      return book;
    }
    case "withdrawBook": {
      const book = await ops.withdrawBook(a.me, a.bookId);
      await publish("books", book.id);
      return book;
    }
    case "removeBook":
      await ops.removeBook(a.me, a.bookId);
      return change("books", a.bookId);
    case "unpickBook":
      await ops.unpickBook(a.bookId);
      return change("books", a.bookId);
    case "listRounds": {
      for (const id of await ops.autoCloseDue()) await publish("round", id);
      return ops.listRounds();
    }
    case "roundDetail": {
      for (const id of await ops.autoCloseDue()) await publish("round", id);
      return ops.roundDetail(a.me, a.roundId);
    }
    case "markFinished": {
      const book = await ops.markFinished(a.me, a.bookId, a.finished);
      await publish("books", book.id);
      return book;
    }
    case "setDone": {
      const book = await ops.setDone(a.bookId, a.done);
      await publish("books", book.id);
      return book;
    }
    case "setNote": {
      const book = await ops.setNote(a.me, a.bookId, a.note);
      await publish("books", book.id);
      return book;
    }
    case "rateBook": {
      const book = await ops.rateBook(a.me, a.bookId, a.stars, a.note);
      await publish("books", book.id);
      return book;
    }
    case "setMeeting": {
      const book = await ops.setMeeting(a.bookId, a.meetingAt);
      await publish("books", book.id);
      return book;
    }
    case "createRound": {
      const id = await ops.createRound(a.me, a.title, a.method, a.secret, a.bookIds, a.closesAt);
      await publish("rounds", id);
      return id;
    }
    case "castBallot":
      await ops.castBallot(a.me, a.roundId, a.payload);
      return change("round", a.roundId);
    case "closeRound":
      await ops.closeRound(a.roundId, a.winnerBookId);
      return change("round", a.roundId);
    case "deleteRound":
      await ops.deleteRound(a.me, a.roundId);
      return change("round", a.roundId);
    default:
      throw new Error(`unknown field ${String(field)}`);
  }
};
