import { defineFunction, secret } from "@aws-amplify/backend";

/**
 * Hardcover (https://hardcover.app) search + book details for the nomination form. The API key
 * (a read:catalog token for John's account) stays here; browsers only ever see this function.
 */
export const hardcover = defineFunction({
  name: "hardcover",
  entry: "./handler.ts",
  timeoutSeconds: 25,
  memoryMB: 512,
  resourceGroupName: "data",
  environment: { HARDCOVER_API_KEY: secret("HARDCOVER_API_KEY") },
});
