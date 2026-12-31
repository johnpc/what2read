#!/usr/bin/env node
// npm 11 omits a few nested *bundled* packages from package-lock.json (under the Amplify data
// constructs), and `npm ci` then refuses the lock. Re-add them after any `npm install`.
import { readFileSync, writeFileSync } from "node:fs";

const lockPath = new URL("../package-lock.json", import.meta.url);
const lock = JSON.parse(readFileSync(lockPath, "utf8"));
const grafts = JSON.parse(readFileSync(new URL("./lock-grafts.json", import.meta.url), "utf8"));
let added = 0;
for (const [key, entry] of Object.entries(grafts)) {
  const parent = key.replace(/\/node_modules\/@opentelemetry\/core$/, "");
  if (!lock.packages[parent]) continue; // that construct isn't installed
  if (!lock.packages[key]) {
    lock.packages[key] = entry;
    added += 1;
  }
}
if (added) writeFileSync(lockPath, JSON.stringify(lock, null, 2) + "\n");
console.log(added ? `fix-lock: grafted ${added} bundled entries` : "fix-lock: nothing to do");
