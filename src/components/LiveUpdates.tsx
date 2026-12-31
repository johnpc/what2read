import { useLiveUpdates } from "@/lib/live";

/** Mounts the AppSync subscriptions once for the whole app. Renders nothing. */
export function LiveUpdates() {
  useLiveUpdates();
  return null;
}
