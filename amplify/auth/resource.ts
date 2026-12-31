import { defineAuth } from "@aws-amplify/backend";

/**
 * Nobody signs in: the app is for a group of friends who pick a name on their device. Auth exists
 * only so the identity pool can hand browsers guest (unauthenticated) credentials for the data API.
 */
export const auth = defineAuth({
  loginWith: { email: true },
});
