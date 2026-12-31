import { cleanupE2E } from "./api";
import { TAG } from "./players";

/** Leftovers from an aborted run would skew "the shelf" in later tests: start clean. */
export default async function globalSetup(): Promise<void> {
  await cleanupE2E(TAG);
}
