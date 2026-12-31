import { DynamoStore } from "./dynamo";
import { makeOps } from "./ops";

type Event = { info?: { fieldName?: string }; arguments?: Record<string, unknown> };

let ops: ReturnType<typeof makeOps> | undefined;

/** One function, every query and mutation: AppSync says which in `info.fieldName`. */
export const handler = async (event: Event): Promise<unknown> => {
  ops ??= makeOps({ store: new DynamoStore() });
  const a = event.arguments ?? {};
  switch (event.info?.fieldName) {
    case "listBooks":
      return ops.listBooks();
    case "nominateBook":
      return ops.nominateBook(a.me, a.book);
    case "removeBook":
      return ops.removeBook(a.me, a.bookId);
    case "unpickBook":
      return ops.unpickBook(a.bookId);
    case "listRounds":
      return ops.listRounds();
    case "roundDetail":
      return ops.roundDetail(a.me, a.roundId);
    case "createRound":
      return ops.createRound(a.me, a.title, a.method, a.secret, a.bookIds);
    case "castBallot":
      return ops.castBallot(a.me, a.roundId, a.payload);
    case "closeRound":
      return ops.closeRound(a.roundId, a.winnerBookId);
    case "deleteRound":
      return ops.deleteRound(a.me, a.roundId);
    default:
      throw new Error(`unknown field ${String(event.info?.fieldName)}`);
  }
};
