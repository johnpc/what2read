// End-to-end check of the API through AppSync as two members. Needs amplify_outputs.json from a
// deployed backend (sandbox or branch). Usage: node scripts/check-flow.mjs
import { readFileSync } from "node:fs";
import { Amplify } from "aws-amplify";
import { generateClient } from "aws-amplify/data";

const outputs = JSON.parse(readFileSync(new URL("../amplify_outputs.json", import.meta.url), "utf8"));
Amplify.configure(outputs);
const client = generateClient({ authMode: "identityPool" });

const must = (r, what) => {
  if (r.errors?.length) throw new Error(`${what}: ${r.errors.map((e) => e.message).join("; ")}`);
  return r.data;
};
const refused = (r, what) => {
  if (!r.errors?.length) throw new Error(`ASSERT: expected a refusal: ${what}`);
  console.log("  ok (refused):", what, "→", r.errors[0].message.replace(/^.*Error:\s*/s, ""));
};
const assert = (cond, msg) => {
  if (!cond) throw new Error(`ASSERT: ${msg}`);
  console.log("  ok:", msg);
};
const A = "John";
const B = "Josh";
const stamp = Date.now();
const created = { books: [], round: null };
const q = client.queries;
const m = client.mutations;

try {
  console.log("hardcover");
  const hits = must(await q.searchBooks({ q: "project hail mary" }), "search");
  assert(hits.length > 0 && hits[0].title.toLowerCase().includes("hail mary"), `search finds it (${hits.length} hits)`);
  const phm = hits.find((h) => h.authors.includes("Andy Weir"));
  assert(phm?.audioSeconds > 50000, `audiobook length comes with the hit (${phm?.audioSeconds}s)`);
  const detail = must(await q.bookDetail({ hardcoverId: phm.hardcoverId }), "detail");
  assert(detail.narrators.includes("Ray Porter") && detail.pages === 476, "detail has narrator and pages");
  refused(await q.bookDetail({ hardcoverId: -1 }), "bad id");

  console.log("shelf");
  const mk = (me, title, extra = {}) =>
    m.nominateBook({ me, book: JSON.stringify({ title, authors: ["Test"], ...extra }) });
  const b1 = must(
    await mk(A, `Check ${stamp} one`, {
      hardcoverId: 900000000 + (stamp % 1e8),
      genres: ["Casual"],
      audioSeconds: 3600,
    }),
    "A nominates",
  );
  const b2 = must(await mk(B, `Check ${stamp} two`), "B nominates");
  const b3 = must(await mk(A, `Check ${stamp} three`), "A nominates 2");
  created.books.push([A, b1.id], [B, b2.id], [A, b3.id]);
  assert(b1.nominatedBy === A && b1.genres[0] === "Casual" && b1.audioSeconds === 3600, "nominator and fields stored");
  refused(await mk(A, `Check ${stamp} dup`, { hardcoverId: b1.hardcoverId }), "duplicate hardcover id");
  refused(await mk("", "x"), "blank name");
  refused(await m.removeBook({ me: B, bookId: b1.id }), "B cannot remove A's book");
  const list = must(await q.listBooks(), "list");
  assert(list.filter((b) => b.title.startsWith(`Check ${stamp}`)).length === 3, "listBooks sees them");

  console.log("round (ranked, secret)");
  const roundId = must(
    await m.createRound({ me: A, title: "Test night", method: "ranked", secret: true, bookIds: [b1.id, b2.id, b3.id] }),
    "create round",
  );
  created.round = roundId;
  refused(
    await m.createRound({ me: A, title: "x", method: "ranked", secret: true, bookIds: [b1.id] }),
    "needs 2+ books",
  );
  must(await m.castBallot({ me: A, roundId, payload: JSON.stringify({ ranking: [b1.id, b3.id, b2.id] }) }), "A votes");
  must(await m.castBallot({ me: B, roundId, payload: JSON.stringify({ ranking: [b2.id, b1.id] }) }), "B votes");
  refused(await m.castBallot({ me: B, roundId, payload: JSON.stringify({ approved: [b1.id] }) }), "wrong ballot shape");
  refused(
    await m.castBallot({ me: B, roundId, payload: JSON.stringify({ ranking: ["nope"] }) }),
    "book outside the round",
  );
  const asB = must(await q.roundDetail({ me: B, roundId }), "detail as B");
  assert(asB.ballots.length === 1 && asB.ballots[0].voter === B, "secret round: B sees only own ballot");
  assert(JSON.parse(asB.ballots[0].payload).ranking[0] === b2.id, "ballot payload round-trips as JSON");
  assert(asB.voters.length === 2, "but sees that both have voted");

  console.log("close");
  refused(await m.closeRound({ roundId, winnerBookId: "nope" }), "winner must be in the round");
  must(await m.closeRound({ roundId, winnerBookId: b1.id }), "close with b1");
  const after = must(await q.roundDetail({ me: B, roundId }), "detail after close");
  assert(after.round.status === "closed" && after.round.winnerBookId === b1.id, "closed with winner");
  assert(after.ballots.length === 2, "closed round reveals everyone's ballots");
  assert(must(await q.listBooks(), "list").find((b) => b.id === b1.id).pickedAt !== null, "winner marked picked");
  refused(
    await m.castBallot({ me: A, roundId, payload: JSON.stringify({ ranking: [b2.id] }) }),
    "ballots frozen after close",
  );
  refused(await m.closeRound({ roundId, winnerBookId: b2.id }), "cannot close twice");
  must(await m.unpickBook({ bookId: b1.id }), "unpick");
  console.log("\nALL CHECKS PASSED");
} finally {
  console.log("cleanup");
  for (const [me, id] of created.books) {
    const r = await m.removeBook({ me, bookId: id });
    if (r.errors?.length) console.log("  (left behind)", id, r.errors[0].message);
  }
  const rounds = must(await q.listRounds(), "rounds");
  const left = rounds.filter((r) => r.title === "Test night" && r.status === "closed");
  if (left.length)
    console.log(`  note: ${left.length} closed test round(s) stay (closed rounds can't be deleted by design)`);
}
