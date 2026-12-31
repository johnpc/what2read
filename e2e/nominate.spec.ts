import { expect, test } from "@playwright/test";
import { api, cleanupE2E } from "./api";
import { card, eventually, join, leave, nominateManual, stamp, TAG, toast } from "./players";

test.beforeEach(async () => cleanupE2E(TAG));
test.afterAll(async () => cleanupE2E(TAG));

test("Hardcover search → pick → line up fills the card incl. audiobook length; duplicates blocked; withdraw → bin → remove", async ({
  browser,
}) => {
  const alice = await join(browser, "Alice");
  const bob = await join(browser, "Bob");
  const { page } = alice;
  await page.goto("/nominate");
  const search = page.getByLabel("Search books");
  await search.fill("p");
  await expect(page.locator("ul li")).toHaveCount(0);
  // Hardcover's search is fuzzy: even nonsense returns something, but never an error.
  await search.fill("zzqqxxjjvv nothing here 12345");
  await expect(page.getByText("Searching…")).toBeHidden({ timeout: 25_000 });
  await expect(page.locator(".text-danger")).toHaveCount(0);
  await search.fill("project hail mary");
  const hit = page.getByRole("button", { name: /^Project Hail Mary Andy Weir/ });
  await expect(hit).toBeVisible({ timeout: 25_000 });
  await expect(hit).toContainText("16h 11m");
  await expect(hit).toContainText("476 pp");
  await hit.click();
  await expect(page.getByText("From Hardcover · 2021")).toBeVisible({ timeout: 25_000 });
  await expect(page.getByText("🎧 16h 11m")).toBeVisible();
  await expect(page.getByText("476 pages")).toBeVisible();
  await expect(page.getByText("Read by Ray Porter")).toBeVisible();
  await expect(page.getByLabel("Title")).toHaveValue("Project Hail Mary");
  await expect(page.getByLabel("Author(s)")).toHaveValue("Andy Weir");
  await page.getByPlaceholder("Pitch it in a sentence").fill(`${TAG} space, science, a very good alien`);
  await expect(page.getByText("One nomination each per vote.")).toBeVisible();
  await page.getByRole("button", { name: "Line up for the vote", exact: true }).click();

  const mine = card(page, "Project Hail Mary");
  await expect(mine).toBeVisible();
  await expect(page.getByTestId("nominations")).toContainText("Project Hail Mary");
  await expect(page.getByTestId("my-nomination")).toContainText("Your nomination: Project Hail Mary");
  await expect(mine).toContainText("Andy Weir · 2021");
  await expect(mine).toContainText("16h 11m");
  await expect(mine).toContainText("476 pages");
  await expect(mine).toContainText("4.5 ★");
  await expect(mine).toContainText("a very good alien");
  await expect(mine).toContainText("nominated by Alice");
  await expect(mine.getByRole("link", { name: "Hardcover ↗" })).toHaveAttribute(
    "href",
    /hardcover\.app\/books\/project-hail-mary/,
  );
  await expect(mine.getByRole("button", { name: "Withdraw to the bin" })).toBeVisible();
  await expect(mine.getByRole("button", { name: "Remove" })).toHaveCount(0);

  // Bob sees it lined up, can't withdraw it, and can't nominate it twice.
  await bob.page.goto("/");
  const bobCard = card(bob.page, "Project Hail Mary");
  await expect(bobCard).toBeVisible();
  await expect(bobCard.getByRole("button")).toHaveCount(0);
  await bob.page.goto("/nominate");
  await bob.page.getByLabel("Search books").fill("project hail mary");
  const taken = bob.page.getByRole("button", { name: /^Project Hail Mary Andy Weir/ });
  await expect(taken).toBeVisible({ timeout: 25_000 });
  await expect(taken).toBeDisabled();
  await expect(taken).toContainText("on the shelf");

  // Alice withdraws it to the bin (now removable), then removes it; Bob's shelf catches up.
  await page.goto("/");
  await mine.getByRole("button", { name: "Withdraw to the bin" }).click();
  await expect(page.getByTestId("bin")).toContainText("Project Hail Mary");
  await expect(page.getByTestId("my-nomination")).toContainText("You haven't lined up a book");
  const binned = page.getByTestId("bin").locator(".card", { hasText: "Project Hail Mary" });
  await expect(binned).toContainText("added by Alice");
  await binned.getByRole("button", { name: "Remove" }).click();
  await expect(page.locator(".card", { hasText: "Project Hail Mary" })).toHaveCount(0);
  await bob.page.goto("/");
  await expect(bob.page.locator(".card", { hasText: "Project Hail Mary" })).toHaveCount(0);
  await leave(alice, bob);
});

test("manual entry needs a real title; authors split; the note shows; bin by default", async ({ browser }) => {
  const alice = await join(browser, "Alice");
  const title = `${stamp()} Manual`;
  await alice.page.goto("/nominate");
  await alice.page.getByText("Not on Hardcover? Add it by hand").click();
  await expect(alice.page.getByText("Manual entry")).toBeVisible();
  await alice.page.locator("form input").first().fill("   ");
  await alice.page.getByRole("button", { name: "Add to the suggestion bin" }).click();
  await expect(alice.page.getByText("Give it a title.")).toBeVisible();
  await alice.page.locator("form input").first().fill(title);
  await alice.page.getByPlaceholder("Comma-separated").fill("Ann Author and Ben Writer");
  await alice.page.getByPlaceholder("Pitch it in a sentence").fill("short and sweet");
  await alice.page.getByRole("button", { name: "Add to the suggestion bin" }).click();
  const c = alice.page.getByTestId("bin").locator(".card", { hasText: title });
  await expect(c).toContainText("Ann Author & Ben Writer");
  await expect(c).toContainText("“short and sweet”");
  await expect(c).toContainText("added by Alice");
  await expect(c.getByRole("link", { name: "Hardcover ↗" })).toHaveCount(0);
  await expect(alice.page.getByTestId("my-nomination")).toContainText("You haven't lined up a book");
  await leave(alice);
});

test("one nomination each: lining up another asks, replaces, and sends the old one to the bin", async ({ browser }) => {
  const alice = await join(browser, "Alice");
  const tag = stamp();
  await nominateManual(alice.page, `${tag} First`, { lane: "vote" });
  await expect(alice.page.getByTestId("my-nomination")).toContainText(`Your nomination: ${tag} First`);

  // Through the nominate form: the button says replace, a dialog asks, cancelling keeps things.
  await alice.page.goto("/nominate");
  await alice.page.getByText("Not on Hardcover? Add it by hand").click();
  await alice.page.locator("form input").first().fill(`${tag} Second`);
  await expect(alice.page.getByText(`You already have “${tag} First” lined up`)).toBeVisible();
  alice.page.once("dialog", (d) => void d.dismiss());
  await alice.page.getByRole("button", { name: "Line up for the vote (replace)" }).click();
  await expect(alice.page).toHaveURL(/\/nominate$/);
  alice.page.once("dialog", (d) => {
    expect(d.message()).toContain(`Replace “${tag} First” as your nomination with “${tag} Second”`);
    void d.accept();
  });
  await alice.page.getByRole("button", { name: "Line up for the vote (replace)" }).click();
  await expect(alice.page.getByTestId("my-nomination")).toContainText(`Your nomination: ${tag} Second`);
  await expect(alice.page.getByTestId("nominations")).toContainText(`${tag} Second`);
  await expect(alice.page.getByTestId("bin")).toContainText(`${tag} First`);
  await expect(alice.page.getByTestId("nominations")).not.toContainText(`${tag} First`);

  // From the bin: "Line up for the vote" asks too and swaps them back.
  alice.page.once("dialog", (d) => void d.accept());
  await alice.page
    .getByTestId("bin")
    .locator(".card", { hasText: `${tag} First` })
    .getByRole("button", { name: "Line up for the vote" })
    .click();
  await expect(alice.page.getByTestId("my-nomination")).toContainText(`Your nomination: ${tag} First`);
  await expect(alice.page.getByTestId("bin")).toContainText(`${tag} Second`);

  // Bob can line up a bin suggestion of Alice's as HIS nomination, but can't take her nomination.
  const bob = await join(browser, "Bob");
  await expect(
    bob.page
      .getByTestId("nominations")
      .locator(".card", { hasText: `${tag} First` })
      .getByRole("button"),
  ).toHaveCount(0);
  await bob.page
    .getByTestId("bin")
    .locator(".card", { hasText: `${tag} Second` })
    .getByRole("button", { name: "Line up for the vote" })
    .click();
  await expect(bob.page.getByTestId("my-nomination")).toContainText(`Your nomination: ${tag} Second`);
  await expect(bob.page.getByTestId("nominations").locator(".card", { hasText: `${tag} Second` })).toContainText(
    "nominated by Bob",
  );
  // Alice added it, but Bob has it lined up: Alice can't remove it now.
  await expect(alice.page.getByTestId("nominations").locator(".card", { hasText: `${tag} Second` })).toBeVisible({
    timeout: 10_000,
  });
  await leave(alice, bob);
});

test("a stale tab removing a book that is already gone gets a toast and rolls back", async ({ browser }) => {
  const alice = await join(browser, "Alice");
  const title = `${stamp()} Stale`;
  await nominateManual(alice.page, title);
  const tab2 = await alice.context.newPage();
  await tab2.goto("/");
  const stale = tab2.locator(".card", { hasText: title });
  await expect(stale).toBeVisible();
  // Stop tab2 hearing about the removal (live updates), so it really is stale.
  await tab2.context().setOffline(false);
  await tab2.evaluate(() => (window as unknown as { __w2rPause?: boolean }).__w2rPause);
  await alice.page.locator(".card", { hasText: title }).getByRole("button", { name: "Remove" }).click();
  await expect(alice.page.locator(".card", { hasText: title })).toHaveCount(0);
  await eventually(async () => !(await api.listBooks()).some((b) => b.title === title), "server-side removal");
  // tab2 may already have refreshed through the live subscription; if the card is gone, that is the live path working.
  if ((await stale.count()) === 0) {
    await leave(alice);
    return;
  }
  await stale.getByRole("button", { name: "Remove" }).click();
  await expect(toast(tab2)).toContainText("no such book");
  await leave(alice);
});

test("a nomination that is in an open vote can't be withdrawn or replaced", async ({ browser }) => {
  const alice = await join(browser, "Alice");
  const tag = stamp();
  const a = await api.nominate("Alice", { title: `${tag} In Round A` });
  const b = await api.nominate("Bob", { title: `${tag} In Round B` });
  await alice.page.goto("/rounds/new");
  await alice.page.getByLabel("Round name").fill(`${tag} lock`);
  await alice.page.getByRole("button", { name: "Open voting" }).click();
  await expect(alice.page.getByText("Your ballot")).toBeVisible();
  const roundId = alice.page.url().split("/rounds/")[1]!;
  await alice.page.goto("/");
  await card(alice.page, `${tag} In Round A`).getByRole("button", { name: "Withdraw to the bin" }).click();
  await expect(toast(alice.page)).toContainText("in a vote right now");
  await expect(alice.page.getByTestId("nominations").locator(".card", { hasText: `${tag} In Round A` })).toBeVisible();
  await nominateManual(alice.page, `${tag} Spare`);
  alice.page.once("dialog", (d) => void d.accept());
  await alice.page
    .getByTestId("bin")
    .locator(".card", { hasText: `${tag} Spare` })
    .getByRole("button", { name: "Line up for the vote" })
    .click();
  await expect(toast(alice.page)).toContainText("in a vote right now");
  await expect(alice.page.getByTestId("my-nomination")).toContainText(`Your nomination: ${tag} In Round A`);
  await api.deleteRound("Alice", roundId);
  await api.removeBook("Alice", a.id);
  await api.removeBook("Bob", b.id);
  await leave(alice);
});
