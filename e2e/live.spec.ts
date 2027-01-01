import { expect, test } from "@playwright/test";
import { api, cleanupE2E } from "./api";
import { join, leave, navLink, openClosePanel, roundCard, stamp, startRound, TAG } from "./players";

test.beforeEach(async () => cleanupE2E(TAG));
test.afterAll(async () => cleanupE2E(TAG));

/** Polls are 30–60 s apart; anything that shows up this fast came over the subscription. */
const LIVE = { timeout: 6_000 };

test("nominations, rounds, votes, closes and deletes reach every open tab without a reload", async ({ browser }) => {
  const tag = stamp();
  const [alice, bob] = await Promise.all([join(browser, "Alice"), join(browser, "Bob")]);
  await expect(bob.page.getByTestId("slot-hero")).toBeVisible();

  // Alice and Carol nominate (through the API, as other devices would); Bob's shelf grows on its own.
  const a = await api.nominate("Alice", { title: `${tag} Live A` });
  await expect(bob.page.locator(".card", { hasText: `${tag} Live A` })).toBeVisible(LIVE);
  const b = await api.nominate("Carol", { title: `${tag} Live B` });
  await expect(bob.page.locator(".card", { hasText: `${tag} Live B` })).toBeVisible(LIVE);
  await expect(bob.page.getByRole("heading", { name: /Lined up for the next vote/ })).toContainText("(2)");

  // Carol swaps her nomination; Bob sees the old one drop to the bin and the new one line up.
  await api.removeBook("Carol", b.id);
  await expect(bob.page.locator(".card", { hasText: `${tag} Live B` })).toHaveCount(0, LIVE);
  const b2 = await api.nominate("Carol", { title: `${tag} Live B2` });
  await expect(bob.page.getByTestId("nominations").locator(".card", { hasText: `${tag} Live B2` })).toBeVisible(LIVE);
  const spare = await api.nominate("Bob", { title: `${tag} Live Spare` }, "bin");
  await expect(bob.page.getByTestId("bin").locator(".card", { hasText: `${tag} Live Spare` })).toBeVisible(LIVE);

  // Alice opens a round; Bob's home shows "voting open" at once.
  await startRound(alice.page, {
    title: `${tag} live round`,
    method: "Approval",
    secret: false,
    books: [`${tag} Live A`, `${tag} Live B2`],
  });
  await expect(roundCard(bob.page, `${tag} live round`)).toContainText("voting open", LIVE);
  await expect(bob.page.getByTestId("next-up")).toContainText("You haven't voted yet");

  // Bob votes; Alice's voter chips and live tally update instantly.
  await roundCard(bob.page, `${tag} live round`).click();
  await bob.page.getByRole("checkbox", { name: `${tag} Live A` }).check();
  await expect(alice.page.getByLabel("Who has voted")).toContainText("Bob", LIVE);
  const tally = alice.page.locator("section", { hasText: "Live tally" });
  await expect(tally.locator("li", { hasText: `${tag} Live A` })).toContainText("1 ✓", LIVE);
  // the ballots panel shows Bob's tick to Alice, live
  const ballots = alice.page.getByLabel("Everyone's ballots");
  await expect(ballots.getByTestId("ballot-card").filter({ hasText: "Bob" })).toContainText(`${tag} Live A`, LIVE);

  // Alice closes; Bob's round page flips to the winner without a reload, and the shelf shrinks.
  await openClosePanel(alice.page);
  await alice.page.getByRole("button", { name: "Close & read" }).click();
  await expect(bob.page.getByText("We're reading").first()).toBeVisible(LIVE);
  await navLink(bob.page, "Now").click();
  await expect(bob.page.getByTestId("nominations")).not.toContainText(`${tag} Live A`);
  await expect(bob.page.getByTestId("reading-now")).toContainText(`${tag} Live A`);
  await expect(bob.page.getByTestId("nominations").locator(".card", { hasText: `${tag} Live B2` })).toBeVisible();

  // Someone puts the book back from History: it returns to the bin live, and Alice lines it up again.
  await api.unpick(a.id);
  await expect(bob.page.getByTestId("bin").locator(".card", { hasText: `${tag} Live A` })).toBeVisible(LIVE);
  await api.promote("Alice", a.id);
  await expect(bob.page.getByTestId("nominations").locator(".card", { hasText: `${tag} Live A` })).toBeVisible(LIVE);

  // A second round is deleted while Bob is looking at it: his page shows the error state at once.
  const r2 = await startRound(alice.page, {
    title: `${tag} gone round`,
    method: "Ranked choice",
    secret: true,
    books: [`${tag} Live A`, `${tag} Live B2`],
  });
  await bob.page.goto(`/rounds/${r2}`);
  await expect(bob.page.getByText("Your ballot")).toBeVisible();
  await api.deleteRound("Alice", r2);
  await expect(bob.page.getByText("Couldn't load this.")).toBeVisible(LIVE);
  await api.removeBook("Alice", a.id);
  await api.removeBook("Carol", b2.id);
  await api.removeBook("Bob", spare.id);
  await leave(alice, bob);
});
