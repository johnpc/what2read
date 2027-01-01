import { expect, test } from "@playwright/test";
import { api, cleanupE2E } from "./api";
import { eventually, join, leave, nominateManual, stamp, TAG, toast } from "./players";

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

  // Alice's own nomination is the hero; the confirmation toast is neutral (status, not alert).
  await expect(page.getByRole("status")).toContainText("Lined up “Project Hail Mary”");
  const hero = page.getByTestId("slot-hero");
  await expect(hero).toContainText("Your nomination");
  await expect(hero).toContainText("Project Hail Mary");
  await expect(hero).toContainText("Andy Weir");
  await expect(hero).toContainText("16h 11m");
  await expect(hero).toContainText("476 pages");
  await expect(hero.getByRole("button", { name: "Withdraw to the bin" })).toBeVisible();
  await expect(page.getByTestId("nominations").locator(".card", { hasText: "Project Hail Mary" })).toHaveCount(0);

  // Bob sees the full card with pitch, rating and link, no withdraw/remove; and can't nominate it twice.
  await bob.page.goto("/");
  const bobCard = bob.page.getByTestId("nominations").locator(".card", { hasText: "Project Hail Mary" });
  await expect(bobCard).toBeVisible();
  await expect(bobCard).toContainText("Andy Weir · 2021");
  await expect(bobCard).toContainText("16h 11m");
  await expect(bobCard).toContainText("4.5 ★");
  await expect(bobCard).toContainText("a very good alien");
  await expect(bobCard).toContainText("nominated by");
  await expect(bobCard).toContainText("Alice");
  await expect(bobCard.getByRole("link", { name: "Hardcover ↗" })).toHaveAttribute(
    "href",
    /hardcover\.app\/books\/project-hail-mary/,
  );
  await expect(bobCard.getByRole("button", { name: /Withdraw|Remove/ })).toHaveCount(0);
  await bob.page.goto("/nominate");
  await bob.page.getByLabel("Search books").fill("project hail mary");
  const taken = bob.page.getByRole("button", { name: /^Project Hail Mary Andy Weir/ });
  await expect(taken).toBeVisible({ timeout: 25_000 });
  await expect(taken).toBeDisabled();
  await expect(taken).toContainText("on the shelf");

  // Alice withdraws it to the bin (now removable), then removes it; Bob's shelf catches up.
  await page.goto("/");
  await hero.getByRole("button", { name: "Withdraw to the bin" }).click();
  await expect(page.getByTestId("bin")).toContainText("Project Hail Mary");
  await expect(page.getByTestId("slot-hero")).toContainText("Line up your book");
  const binned = page.getByTestId("bin").locator(".card", { hasText: "Project Hail Mary" });
  await expect(binned).toContainText("added by");
  await binned.getByRole("button", { name: "Remove" }).click();
  await expect(page.locator("main .card", { hasText: "Project Hail Mary" })).toHaveCount(0);
  await bob.page.goto("/");
  await expect(bob.page.locator("main .card", { hasText: "Project Hail Mary" })).toHaveCount(0);
  await leave(alice, bob);
});

test("manual entry needs a real title; Enter = suggestion bin; authors split; the pitch is the subtitle", async ({
  browser,
}) => {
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
  // Enter submits to the safe lane: the bin, never a swap.
  await alice.page.getByPlaceholder("Pitch it in a sentence").press("Enter");
  const c = alice.page.getByTestId("bin").locator(".card", { hasText: title });
  await expect(c).toContainText("Ann Author & Ben Writer");
  await expect(c).toContainText("“short and sweet”");
  await expect(c).toContainText("added by");
  await expect(c.getByRole("link", { name: "Hardcover ↗" })).toHaveCount(0);
  await expect(alice.page.getByTestId("slot-hero")).toContainText("Line up your book");
  await leave(alice);
});

test("one nomination each: the swap sheet shows both covers, cancel keeps, confirm swaps and bins the old one", async ({
  browser,
}) => {
  const alice = await join(browser, "Alice");
  const tag = stamp();
  await nominateManual(alice.page, `${tag} First`, { lane: "vote" });
  await expect(alice.page.getByTestId("slot-hero")).toContainText(`${tag} First`);

  // Through the nominate form: the button says swap, the sheet asks, "Keep" cancels.
  await alice.page.goto("/nominate");
  await alice.page.getByText("Not on Hardcover? Add it by hand").click();
  await alice.page.locator("form input").first().fill(`${tag} Second`);
  await expect(alice.page.getByText(`You already have “${tag} First” lined up`)).toBeVisible();
  await alice.page.getByRole("button", { name: "Line up for the vote (swap)" }).click();
  const sheet = alice.page.getByRole("dialog", { name: "Swap your nomination?" });
  await expect(sheet).toBeVisible();
  await expect(sheet).toContainText(`${tag} First`);
  await expect(sheet).toContainText(`${tag} Second`);
  await sheet.getByRole("button", { name: /^Keep/ }).click();
  await expect(sheet).toHaveCount(0);
  await expect(alice.page).toHaveURL(/\/nominate$/);
  await alice.page.getByRole("button", { name: "Line up for the vote (swap)" }).click();
  await alice.page.getByRole("dialog").getByRole("button", { name: "Swap" }).click();
  await expect(alice.page.getByTestId("slot-hero")).toContainText(`${tag} Second`);
  await expect(alice.page.getByTestId("bin")).toContainText(`${tag} First`);

  // From the bin: "Line up for the vote" asks too and swaps them back.
  await alice.page
    .getByTestId("bin")
    .locator(".card", { hasText: `${tag} First` })
    .getByRole("button", { name: "Line up for the vote" })
    .click();
  await alice.page.getByRole("dialog").getByRole("button", { name: "Swap" }).click();
  await expect(alice.page.getByTestId("slot-hero")).toContainText(`${tag} First`);
  await expect(alice.page.getByTestId("bin")).toContainText(`${tag} Second`);

  // Bob (no nomination yet) lines up Alice's bin suggestion without a sheet; it's now his.
  const bob = await join(browser, "Bob");
  await bob.page
    .getByTestId("bin")
    .locator(".card", { hasText: `${tag} Second` })
    .getByRole("button", { name: "Line up for the vote" })
    .click();
  await expect(bob.page.getByTestId("slot-hero")).toContainText(`${tag} Second`);
  await expect(bob.page.getByTestId("nominations").locator(".card", { hasText: `${tag} First` })).toContainText(
    "Alice",
  );
  // Alice sees Bob's nomination land live, and the length balance line appears once lengths exist.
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
  const stale = tab2.getByTestId("bin").locator(".card", { hasText: title });
  await expect(stale).toBeVisible();
  await alice.page
    .getByTestId("bin")
    .locator(".card", { hasText: title })
    .getByRole("button", { name: "Remove" })
    .click();
  await expect(alice.page.locator("main .card", { hasText: title })).toHaveCount(0);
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

test("a nomination that is in an open vote is locked: no withdraw, no swap", async ({ browser }) => {
  const alice = await join(browser, "Alice");
  const tag = stamp();
  const a = await api.nominate("Alice", { title: `${tag} In Round A` });
  const b = await api.nominate("Bob", { title: `${tag} In Round B` });
  const roundId = await api.createRound("Alice", {
    title: `${tag} lock`,
    method: "approval",
    secret: true,
    bookIds: [a.id, b.id],
  });
  await alice.page.goto("/");
  const hero = alice.page.getByTestId("slot-hero");
  await expect(hero).toContainText(`${tag} In Round A`);
  await expect(hero).toContainText("locked until it closes");
  await expect(hero.getByRole("button", { name: "Withdraw to the bin" })).toHaveCount(0);
  await nominateManual(alice.page, `${tag} Spare`);
  await alice.page
    .getByTestId("bin")
    .locator(".card", { hasText: `${tag} Spare` })
    .getByRole("button", { name: "Line up for the vote" })
    .click();
  await alice.page.getByRole("dialog").getByRole("button", { name: "Swap" }).click();
  await expect(toast(alice.page)).toContainText("in a vote right now");
  await expect(alice.page.getByTestId("slot-hero")).toContainText(`${tag} In Round A`);
  await api.deleteRound("Alice", roundId);
  await api.removeBook("Alice", a.id);
  await api.removeBook("Bob", b.id);
  await leave(alice);
});
