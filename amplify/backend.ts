import { defineBackend } from "@aws-amplify/backend";
import { RemovalPolicy } from "aws-cdk-lib";
import { AttributeType, BillingMode, Table } from "aws-cdk-lib/aws-dynamodb";
import { auth } from "./auth/resource";
import { data } from "./data/resource";
import { api } from "./functions/api/resource";
import { hardcover } from "./functions/hardcover/resource";

const backend = defineBackend({ auth, data, api, hardcover });

// Three small tables, reached only by the api function. On-demand billing: a club's worth of rows.
const stack = backend.data.stack;
const table = (id: string, sortKey?: string): Table =>
  new Table(stack, id, {
    partitionKey: { name: sortKey ? "roundId" : "id", type: AttributeType.STRING },
    ...(sortKey ? { sortKey: { name: sortKey, type: AttributeType.STRING } } : {}),
    billingMode: BillingMode.PAY_PER_REQUEST,
    pointInTimeRecoverySpecification: { pointInTimeRecoveryEnabled: true },
    removalPolicy: RemovalPolicy.RETAIN,
  });
const books = table("Books");
const rounds = table("Rounds");
const ballots = table("Ballots", "voter");

const fn = backend.api.resources.lambda;
books.grantReadWriteData(fn);
rounds.grantReadWriteData(fn);
ballots.grantReadWriteData(fn);
backend.api.addEnvironment("BOOKS_TABLE", books.tableName);
backend.api.addEnvironment("ROUNDS_TABLE", rounds.tableName);
backend.api.addEnvironment("BALLOTS_TABLE", ballots.tableName);

backend.addOutput({
  custom: { tables: { books: books.tableName, rounds: rounds.tableName, ballots: ballots.tableName } },
});
