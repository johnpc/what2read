import { Amplify } from "aws-amplify";
import { generateClient } from "aws-amplify/data";
import { getAmplifyDataClientConfig } from "@aws-amplify/backend/function/runtime";
import type { Schema } from "../../data/resource";

// The generated `$amplify/env/api` module only exists after a sandbox/pipeline synth, so CI's
// typecheck can't see it; the same variables are on process.env at runtime.
const env = process.env as unknown as Parameters<typeof getAmplifyDataClientConfig>[0];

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
