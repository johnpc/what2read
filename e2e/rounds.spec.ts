import { expect, test, type Page } from "@playwright/test";
import { api, cleanupE2E } from "./api";
import {
  eventually,
  join,
  leave,
  navLink,
  openClosePanel,
  placeNext,
  roundCard,
  stamp,
  startRound,
  TAG,
  toast,
} from "./players";

test.beforeEach(async () => cleanupE2E(TAG));
test.afterAll(async () => cleanupE2E(TAG));

const ballotBox = (page: Page, title: string) => page.getByRole("checkbox", { name: title });

test("approval, open ballot: three players vote, everyone sees the live tally, anyone can close", async ({
  browser,
}) => {
  const tag = stamp();
  const titles = ["Approval A", "Approval B", "Approval C"].map((t) => `${tag} ${t}`);
  for (const [i, t] of titles.entries()) await api.nominate(["Alice", "Bob", "Carol"][i]!, { title: t });
  const [alice, bob, carol] = await Promise.all([join(browser, "Alice"), join(browser, "Bob"), join(browser, "Carol")]);

  const roundId = await startRound(alice.page, {
    title: `${tag} approval`,
    method: "Approval",
    secret: false,
    books: titles,
  });
  await expect(alice.page.getByText("Approval · open ballot · open")).toBeVisible();
  await expect(alice.page.getByText("Nobody has voted yet.")).toBeVisible();
  await expect(alice.page.getByText("Live tally")).toBeVisible();

  for (const p of [bob, carol]) await p.page.goto(`/rounds/${roundId}`);
  await ballotBox(bob.page, titles[0]!).check();
  await ballotBox(bob.page, titles[1]!).check();
  await expect(bob.page.getByText("Saved. Change it any time")).toBeVisible();
  await ballotBox(carol.page, titles[1]!).check();
  await expect(carol.page.getByText("Saved. Change it any time")).toBeVisible();

  // Alice's page polls: both voters appear and the tally shows B leading with 2.
  const voters = alice.page.getByLabel("Who has voted");
  await expect(voters).toContainText("Bob", { timeout: 20_000 });
  await expect(voters).toContainText("Carol", { timeout: 20_000 });
  const tally = alice.page.locator("section", { hasText: "Live tally" });
  await expect(tally).toContainText("2 ballots");
  await expect(tally.locator("li", { hasText: titles[1]! })).toContainText("2 ✓");
  await expect(tally.locator("li", { hasText: titles[0]! })).toContainText("1 ✓");
  await expect(tally.locator("li", { hasText: titles[2]! })).toContainText("0 ✓");

  // Bob changes his mind: unticking persists (wait for the server before reloading; the UI is optimistic).
  await ballotBox(bob.page, titles[0]!).uncheck();
  await eventually(async () => {
    const p = (await api.myBallot("Bob", roundId)) as { approved: string[] } | undefined;
    return p?.approved.length === 1;
  }, "Bob's uncheck to reach the server");
  await bob.page.reload();
  await expect(ballotBox(bob.page, titles[0]!)).not.toBeChecked();
  await expect(ballotBox(bob.page, titles[1]!)).toBeChecked();

  // Alice (a nominator who hasn't voted) is listed as "waiting on".
  await expect(alice.page.getByTestId("waiting-on")).toContainText("Alice");
  await expect(alice.page.getByTestId("waiting-on")).not.toContainText("Bob");

  // Carol (not the creator) closes with the leader preselected.
  await openClosePanel(carol.page);
  await expect(carol.page.getByText("2 of you have voted.")).toBeVisible({ timeout: 20_000 });
  await expect(carol.page.getByRole("button", { name: "Delete round" })).toHaveCount(0);
  await expect(carol.page.getByLabel("Winner")).toHaveValue(/.+/);
  const chosen = await carol.page.getByLabel("Winner").locator("option:checked").textContent();
  expect(chosen).toContain(`${titles[1]} (leading)`);
  await carol.page.getByRole("button", { name: "Close & read" }).click();
  await expect(carol.page.getByText("We're reading")).toBeVisible();
  await expect(carol.page.getByText(titles[1]!).first()).toBeVisible();
  await expect(carol.page.getByText("Your ballot")).toHaveCount(0);
  await expect(carol.page.getByText("Results")).toBeVisible();

  // Alice and Bob catch up by polling.
  await expect(alice.page.getByText("We're reading")).toBeVisible({ timeout: 20_000 });
  await expect(bob.page.getByText("We're reading")).toBeVisible({ timeout: 20_000 });

  // The winner is now "We're reading": off the nominations, on the reading card; then done → Read → back to the bin.
  await navLink(alice.page, "Now").click();
  await expect(alice.page.getByTestId("nominations")).not.toContainText(titles[1]!);
  const reading = alice.page.getByTestId("reading-now");
  await expect(reading).toContainText(titles[1]!);
  await expect(alice.page.getByTestId("next-up")).toContainText("We're reading");
  await reading.getByRole("button", { name: "I finished it" }).click();
  await expect(reading.getByRole("button", { name: "✓ I finished it" })).toBeVisible();
  await expect(reading.getByLabel("Finished")).toContainText("Alice");
  await navLink(bob.page, "Now").click();
  await navLink(bob.page, "Now").click();
  await expect(bob.page.getByTestId("reading-now").getByLabel("Finished")).toContainText("Alice", { timeout: 10_000 });
  alice.page.once("dialog", (d) => void d.accept());
  await reading.getByRole("button", { name: "We're done with it" }).click();
  await expect(alice.page.getByTestId("reading-now")).toHaveCount(0);
  await navLink(alice.page, "History").click();
  await expect(roundCard(alice.page, `${tag} approval`)).toContainText(`→ ${titles[1]}`);
  const readCard = alice.page.getByTestId("read-list").locator(".card", { hasText: titles[1]! });
  await expect(readCard).toContainText("finished by");
  await readCard.getByRole("button", { name: "Back to suggestions" }).click();
  await expect(readCard).toHaveCount(0);
  await eventually(
    async () => (await api.listBooks()).find((b) => b.title === titles[1])?.pickedAt === null,
    "unpick to reach the server",
  );
  await navLink(alice.page, "Now").click();
  await expect(alice.page.getByTestId("bin").locator(".card", { hasText: titles[1]! })).toBeVisible();
  await leave(alice, bob, carol);
});

test("ranked, secret ballot: others' ballots stay hidden until close; results compare methods", async ({ browser }) => {
  const tag = stamp();
  const titles = ["Ranked A", "Ranked B", "Ranked C"].map((t) => `${tag} ${t}`);
  for (const [i, t] of titles.entries()) await api.nominate(["Alice", "Bob", "Carol"][i]!, { title: t });
  const [alice, bob, carol] = await Promise.all([join(browser, "Alice"), join(browser, "Bob"), join(browser, "Carol")]);
  const roundId = await startRound(bob.page, {
    title: `${tag} ranked`,
    method: "Ranked choice",
    secret: true,
    books: titles,
  });
  await expect(bob.page.getByText("Ranked choice · secret ballot · open")).toBeVisible();
  await expect(bob.page.getByText("Live tally")).toHaveCount(0);

  // Bob ranks C, A, B, then moves B up: C, B, A. A partial ranking is a draft, not a vote.
  await placeNext(bob.page, titles[2]!).click();
  await expect(bob.page.getByText("Rank 2 more books to cast your ballot")).toBeVisible();
  await expect(bob.page.getByLabel("Who has voted")).toHaveCount(0);
  await placeNext(bob.page, titles[0]!).click();
  await expect(bob.page.getByText("Rank 1 more book to cast your ballot")).toBeVisible();
  await placeNext(bob.page, titles[1]!).click();
  const rows = bob.page.locator("ol li");
  await expect(rows).toHaveCount(3);
  await expect(bob.page.getByText("Saved. Change it any time")).toBeVisible();
  await rows.nth(2).getByRole("button", { name: "Move up" }).click();
  await expect(rows.nth(1)).toContainText(titles[1]!);
  await expect(rows.nth(2)).toContainText(titles[0]!);
  await expect(bob.page.getByText("Saved. Change it any time")).toBeVisible();
  await expect(rows.nth(0).getByRole("button", { name: "Move up" })).toBeDisabled();
  await expect(rows.nth(2).getByRole("button", { name: "Move down" })).toBeDisabled();
  // Removing one makes it a draft again; the saved ballot stays complete on the server.
  await rows.nth(1).getByRole("button", { name: "Remove from ranking" }).click();
  await expect(bob.page.getByText("Rank 1 more book to cast your ballot")).toBeVisible();
  await placeNext(bob.page, titles[1]!).click();
  await expect(bob.page.getByText("Saved. Change it any time")).toBeVisible();
  await expect(rows.nth(2)).toContainText(titles[1]!); // order is now C, A, B

  // Alice ranks A, C, B. Carol ranks A, B, C.
  await alice.page.goto(`/rounds/${roundId}`);
  for (const i of [0, 2, 1]) await placeNext(alice.page, titles[i]!).click();
  await expect(alice.page.getByText("Saved. Change it any time")).toBeVisible();
  await carol.page.goto(`/rounds/${roundId}`);
  for (const i of [0, 1, 2]) await placeNext(carol.page, titles[i]!).click();
  await expect(carol.page.getByText("Saved. Change it any time")).toBeVisible();

  // Secret: Carol sees who voted but no tally; her own ballot survives a reload.
  await expect(carol.page.getByLabel("Who has voted")).toContainText("Bob");
  await expect(carol.page.getByLabel("Who has voted")).toContainText("Alice");
  await expect(carol.page.getByText("Live tally")).toHaveCount(0);
  await expect(carol.page.getByText("Results")).toHaveCount(0);
  await carol.page.reload();
  await expect(carol.page.locator("ol li")).toHaveCount(3);
  await expect(carol.page.locator("ol li").first()).toContainText(titles[0]!);

  // Close from Alice's page: IRV says A (2 first choices of 3 = majority).
  await openClosePanel(alice.page);
  await expect(alice.page.getByText("3 of you have voted.")).toBeVisible({ timeout: 20_000 });
  const chosen = await alice.page.getByLabel("Winner").locator("option:checked").textContent();
  expect(chosen).toContain(`${titles[0]} (leading)`);
  await alice.page.getByRole("button", { name: "Close & read" }).click();
  await expect(alice.page.getByText("We're reading")).toBeVisible();
  const results = alice.page.locator("section", { hasText: "Results" }).first();
  await expect(results).toContainText("3 ballots · instant-runoff final round");
  await expect(results.locator("li", { hasText: titles[0]! }).first()).toContainText("2 votes");
  await alice.page.getByText("How other methods would have called it").click();
  await expect(results).toContainText("R1:");
  await expect(results).toContainText("Borda count");
  await expect(results.getByText("Condorcet winner")).toBeVisible();
  await expect(results.locator("strong", { hasText: titles[0]! })).toBeVisible();

  // Everyone's ballots, in full: Bob's order was C, A, B; Alice's own card is marked.
  const ballots = alice.page.getByLabel("Everyone's ballots");
  const bobCard = ballots.getByTestId("ballot-card").filter({ hasText: "Bob" });
  for (const [i, t] of [titles[2], titles[0], titles[1]].entries()) {
    const line = bobCard.locator("ol li").nth(i);
    await expect(line.locator("span").first()).toHaveText(`${i + 1}.`);
    await expect(line).toContainText(t!);
  }
  await expect(ballots.getByTestId("ballot-card").filter({ hasText: "(you)" })).toContainText("Alice");
  await expect(ballots.getByTestId("ballot-card").filter({ hasText: "Carol" }).locator("ol li")).toHaveCount(3);
  // Bob, on his own page, sees the same three ballots once he has caught up.
  await expect(bob.page.getByLabel("Everyone's ballots").getByTestId("ballot-card")).toHaveCount(3, {
    timeout: 20_000,
  });

  // Bob, who was mid-edit, sees the close by polling; a late ballot change is refused.
  await expect(bob.page.getByText("We're reading")).toBeVisible({ timeout: 20_000 });
  await expect(bob.page.getByText("Your ballot")).toHaveCount(0);
  await leave(alice, bob, carol);
});

test("10 points: the budget is enforced in the UI and the tally sums it", async ({ browser }) => {
  const tag = stamp();
  const titles = ["Points A", "Points B"].map((t) => `${tag} ${t}`);
  for (const [i, t] of titles.entries()) await api.nominate(["Carol", "Alice"][i]!, { title: t });
  const [alice, carol] = await Promise.all([join(browser, "Alice"), join(browser, "Carol")]);
  const roundId = await startRound(carol.page, {
    title: `${tag} points`,
    method: "10 points",
    secret: false,
    books: titles,
  });
  const row = (p: Page, t: string) =>
    p.locator("li", { hasText: t }).filter({ has: p.getByRole("button", { name: "More points" }) });
  const rowA = row(carol.page, titles[0]!);
  await expect(rowA.getByRole("button", { name: "Fewer points" })).toBeDisabled();
  for (let i = 0; i < 7; i++) await rowA.getByRole("button", { name: "More points" }).click();
  await expect(carol.page.getByText("3 of 10 points left")).toBeVisible();
  const rowB = row(carol.page, titles[1]!);
  for (let i = 0; i < 3; i++) await rowB.getByRole("button", { name: "More points" }).click();
  await expect(carol.page.getByText("0 of 10 points left")).toBeVisible();
  await expect(rowA.getByRole("button", { name: "More points" })).toBeDisabled();
  await expect(rowB.getByRole("button", { name: "More points" })).toBeDisabled();
  await rowB.getByRole("button", { name: "Fewer points" }).click();
  await expect(carol.page.getByText("1 of 10 points left")).toBeVisible();
  await expect(carol.page.getByText("Saved. Change it any time")).toBeVisible();

  await alice.page.goto(`/rounds/${roundId}`);
  await row(alice.page, titles[1]!).getByRole("button", { name: "More points" }).click({ clickCount: 5 });
  await expect(alice.page.getByText("Saved. Change it any time")).toBeVisible();
  const tally = alice.page.locator("section", { hasText: "Live tally" });
  await expect(tally).toContainText("2 ballots", { timeout: 20_000 });
  await expect(tally.locator("li", { hasText: titles[0]! })).toContainText("7 pts");
  await expect(tally.locator("li", { hasText: titles[1]! })).toContainText("7 pts");
  // a tie: closing asks for a pick
  await openClosePanel(alice.page);
  await expect(alice.page.getByText("It's a tie: pick the winner.")).toBeVisible();
  await alice.page.getByLabel("Winner").selectOption({ label: `${titles[1]} (leading)` });
  await alice.page.getByRole("button", { name: "Close & read" }).click();
  await expect(alice.page.getByText("We're reading")).toBeVisible();
  await expect(alice.page.locator("main .card", { hasText: "We're reading" }).first()).toContainText(titles[1]!);
  await leave(alice, carol);
});

test("starting a round needs two books; the creator alone can delete an open round", async ({ browser }) => {
  const tag = stamp();
  const [alice, bob] = await Promise.all([join(browser, "Alice"), join(browser, "Bob")]);
  await alice.page.goto("/rounds/new");
  await expect(alice.page.getByText("Need at least two nominations")).toBeVisible();
  await expect(alice.page.getByRole("button", { name: "Open voting" })).toBeDisabled();
  const a = await api.nominate("Alice", { title: `${tag} Del A` });
  const b = await api.nominate("Bob", { title: `${tag} Del B` });
  await alice.page.reload();
  await expect(alice.page.getByText("(2 picked)")).toBeVisible();
  await alice.page.locator("section button.card", { hasText: `${tag} Del A` }).click();
  await expect(alice.page.getByText("(1 picked)")).toBeVisible();
  await expect(alice.page.getByRole("button", { name: "Open voting" })).toBeDisabled();
  await alice.page.locator("section button.card", { hasText: `${tag} Del A` }).click();
  await alice.page.getByLabel("Round name").fill(`${tag} delete me`);
  await alice.page.getByRole("button", { name: "Open voting" }).click();
  await expect(alice.page.getByText("Your ballot")).toBeVisible();
  const roundId = alice.page.url().split("/rounds/")[1]!;

  await bob.page.goto(`/rounds/${roundId}`);
  await expect(bob.page.getByText("Your ballot")).toBeVisible();
  await openClosePanel(bob.page);
  await expect(bob.page.getByRole("button", { name: "Delete round" })).toHaveCount(0);
  await bob.page.goto("/");
  await expect(roundCard(bob.page, `${tag} delete me`)).toContainText("voting open");
  // The vote bar follows Bob (he hasn't voted) and disappears once he has.
  await expect(bob.page.getByTestId("vote-bar")).toContainText(`${tag} delete me`);
  await bob.page.goto(`/rounds/${roundId}`);
  await placeNext(bob.page, `${tag} Del A`).click();
  await placeNext(bob.page, `${tag} Del B`).click();
  await expect(bob.page.getByText("Saved. Change it any time")).toBeVisible();

  await expect(bob.page.getByTestId("vote-bar")).toHaveCount(0);
  await openClosePanel(alice.page);
  alice.page.once("dialog", (d) => void d.accept());
  await alice.page.getByRole("button", { name: "Delete round" }).click();
  await expect(alice.page.getByTestId("slot-hero")).toBeVisible();
  await expect(roundCard(alice.page, `${tag} delete me`)).toHaveCount(0);
  // Bob, still on the round, gets the error state once his poll fails.
  await expect(bob.page.getByText("Couldn't load this.")).toBeVisible({ timeout: 20_000 });
  await bob.page.goto("/");
  await expect(roundCard(bob.page, `${tag} delete me`)).toHaveCount(0);
  await api.removeBook("Alice", a.id);
  await api.removeBook("Bob", b.id);
  await leave(alice, bob);
});

test("voting after someone else closed the round is refused with a toast", async ({ browser }) => {
  const tag = stamp();
  const a = await api.nominate("Alice", { title: `${tag} Late A` });
  const b = await api.nominate("Bob", { title: `${tag} Late B` });
  const alice = await join(browser, "Alice");
  const roundId = await startRound(alice.page, {
    title: `${tag} late`,
    method: "Approval",
    secret: true,
    books: [`${tag} Late A`, `${tag} Late B`],
  });
  await api.closeRound(roundId, a.id);
  // Alice's page hasn't polled yet: her tick goes to a closed round.
  await ballotBox(alice.page, `${tag} Late A`).check();
  await expect(toast(alice.page)).toContainText("round is closed");
  await expect(alice.page.getByText("We're reading")).toBeVisible({ timeout: 20_000 });
  await api.unpick(a.id);
  await api.removeBook("Alice", a.id);
  await api.removeBook("Bob", b.id);
  await leave(alice);
});

test("an unknown round shows the error state with a retry", async ({ browser }) => {
  const alice = await join(browser, "Alice", "/rounds/does-not-exist");
  await expect(alice.page.getByText("Couldn't load this.")).toBeVisible();
  await expect(alice.page.getByRole("button", { name: "Retry" })).toBeVisible();
  await leave(alice);
});
