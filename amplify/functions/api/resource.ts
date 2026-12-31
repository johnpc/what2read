import { defineFunction } from "@aws-amplify/backend";

/** Every read and write of the shelf, rounds and ballots. Tables are wired in backend.ts. */
export const api = defineFunction({
  name: "api",
  entry: "./handler.ts",
  timeoutSeconds: 15,
  memoryMB: 512,
  resourceGroupName: "data",
});
