import { Amplify } from "aws-amplify";
import { generateClient } from "aws-amplify/data";
import { getAmplifyDataClientConfig } from "@aws-amplify/backend/function/runtime";
import { env } from "$amplify/env/api";
import type { Schema } from "../../data/resource";

let client: ReturnType<typeof generateClient<Schema>> | undefined;

async function dataClient() {
  if (!client) {
    const { resourceConfig, libraryOptions } = await getAmplifyDataClientConfig(env);
    Amplify.configure(resourceConfig, libraryOptions);
    client = generateClient<Schema>();
  }
  return client;
}

/**
 * Tell every open tab something changed (data/resource.ts ChangeEvent → onCreate subscription).
 * A failure here must never fail the write itself; the tabs still poll.
 */
export async function publish(kind: "books" | "rounds" | "round", targetId: string): Promise<void> {
  try {
    const c = await dataClient();
    const { errors } = await c.models.ChangeEvent.create({ kind, targetId });
    if (errors?.length) console.warn("publish: ", errors.map((e) => e.message).join("; "));
  } catch (e) {
    console.warn("publish failed", e);
  }
}
