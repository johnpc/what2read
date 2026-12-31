import { expect, test } from "@playwright/test";
import { api, cleanupE2E } from "./api";
import { eventually, join, leave, nominateManual, stamp, TAG, toast } from "./players";

test.beforeEach(async () => cleanupE2E(TAG));
test.afterAll(async () => cleanupE2E(TAG));

test("Hardcover search → pick → nominate fills the card, incl. audiobook length; duplicates are blocked", async ({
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
  await page.getByRole("button", { name: "Add to the shelf" }).click();

  const card = page.locator(".card", { hasText: "Project Hail Mary" }).first();
  await expect(card).toBeVisible();
  await expect(card).toContainText("Andy Weir · 2021");
  await expect(card).toContainText("16h 11m");
  await expect(card).toContainText("476 pages");
  await expect(card).toContainText("4.5 ★");
  await expect(card).toContainText("a very good alien");
  await expect(card).toContainText("nominated by Alice");
  await expect(card.getByRole("link", { name: "Hardcover ↗" })).toHaveAttribute(
    "href",
    /hardcover\.app\/books\/project-hail-mary/,
  );
  await expect(card.getByRole("button", { name: "Remove" })).toBeVisible();

  // Bob sees it on the shelf without a Remove button, and can't nominate it twice.
  await bob.page.goto("/");
  const bobCard = bob.page.locator(".card", { hasText: "Project Hail Mary" }).first();
  await expect(bobCard).toBeVisible();
  await expect(bobCard.getByRole("button", { name: "Remove" })).toHaveCount(0);
  await bob.page.goto("/nominate");
  await bob.page.getByLabel("Search books").fill("project hail mary");
  const taken = bob.page.getByRole("button", { name: /^Project Hail Mary Andy Weir/ });
  await expect(taken).toBeVisible({ timeout: 25_000 });
  await expect(taken).toBeDisabled();
  await expect(taken).toContainText("on the shelf");

  // Alice removes it; Bob's shelf catches up on reload.
  await page.goto("/");
  await card.getByRole("button", { name: "Remove" }).click();
  await expect(page.locator(".card", { hasText: "Project Hail Mary" })).toHaveCount(0);
  await bob.page.goto("/");
  await expect(bob.page.locator(".card", { hasText: "Project Hail Mary" })).toHaveCount(0);
  await leave(alice, bob);
});

test("manual entry needs a real title; authors split; the note shows", async ({ browser }) => {
  const alice = await join(browser, "Alice");
  const title = `${stamp()} Manual`;
  await alice.page.goto("/nominate");
  await alice.page.getByText("Not on Hardcover? Add it by hand").click();
  await expect(alice.page.getByText("Manual entry")).toBeVisible();
  await alice.page.locator("form input").first().fill("   ");
  await alice.page.getByRole("button", { name: "Add to the shelf" }).click();
  await expect(alice.page.getByText("Give it a title.")).toBeVisible();
  await alice.page.locator("form input").first().fill(title);
  await alice.page.getByPlaceholder("Comma-separated").fill("Ann Author and Ben Writer");
  await alice.page.getByPlaceholder("Pitch it in a sentence").fill("short and sweet");
  await alice.page.getByRole("button", { name: "Add to the shelf" }).click();
  const card = alice.page.locator(".card", { hasText: title });
  await expect(card).toContainText("Ann Author & Ben Writer");
  await expect(card).toContainText("“short and sweet”");
  await expect(card.getByRole("link", { name: "Hardcover ↗" })).toHaveCount(0);
  await leave(alice);
});

test("a stale tab removing a book that is already gone gets a toast and rolls back", async ({ browser }) => {
  const alice = await join(browser, "Alice");
  const title = `${stamp()} Stale`;
  await nominateManual(alice.page, title);
  const tab2 = await alice.context.newPage();
  await tab2.goto("/");
  const stale = tab2.locator(".card", { hasText: title });
  await expect(stale).toBeVisible();
  await alice.page.locator(".card", { hasText: title }).getByRole("button", { name: "Remove" }).click();
  await expect(alice.page.locator(".card", { hasText: title })).toHaveCount(0);
  await eventually(async () => !(await api.listBooks()).some((b) => b.title === title), "server-side removal");
  await stale.getByRole("button", { name: "Remove" }).click();
  await expect(toast(tab2)).toContainText("no such book");
  await leave(alice);
});

test("a book sitting in an open round cannot be removed", async ({ browser }) => {
  const alice = await join(browser, "Alice");
  const tag = stamp();
  const a = await api.nominate("Alice", { title: `${tag} In Round A` });
  const b = await api.nominate("Alice", { title: `${tag} In Round B` });
  await alice.page.goto("/rounds/new");
  await alice.page.getByLabel("Round name").fill(`${tag} lock`);
  await alice.page.getByRole("button", { name: "Open voting" }).click();
  await expect(alice.page.getByText("Your ballot")).toBeVisible();
  const roundId = alice.page.url().split("/rounds/")[1]!;
  await alice.page.goto("/");
  await alice.page
    .locator(".card", { hasText: `${tag} In Round A` })
    .getByRole("button", { name: "Remove" })
    .click();
  await expect(toast(alice.page)).toContainText("still open");
  // rolled back: the card is still there
  await expect(alice.page.locator(".card", { hasText: `${tag} In Round A` })).toBeVisible();
  await api.deleteRound("Alice", roundId);
  await api.removeBook("Alice", a.id);
  await api.removeBook("Alice", b.id);
  await leave(alice);
});
