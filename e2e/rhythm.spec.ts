import { expect, test } from "@playwright/test";
import { api, cleanupE2E } from "./api";
import { join, leave, stamp, TAG } from "./players";

test.beforeEach(async () => cleanupE2E(TAG));
test.afterAll(async () => cleanupE2E(TAG));

test("a round with a deadline closes itself to the leader; the strip, meeting date and next vote follow", async ({
  browser,
}) => {
  const tag = stamp();
  const a = await api.nominate("Alice", { title: `${tag} Due A`, audioSeconds: 36000 });
  const b = await api.nominate("Bob", { title: `${tag} Due B`, audioSeconds: 7200 });
  const alice = await join(browser, "Alice");
  // Length balance shows on the shelf once lengths exist.
  await expect(alice.page.getByTestId("length-balance")).toContainText("12h total");
  await expect(alice.page.getByTestId("length-balance")).toContainText("avg 6h");
  await expect(alice.page.getByTestId("next-up")).toContainText("2 books lined up, yours is");

  const closesAt = new Date(Date.now() + 4_000).toISOString();
  const roundId = await api.createRound("Alice", {
    title: `${tag} due`,
    method: "approval",
    secret: false,
    bookIds: [a.id, b.id],
    closesAt,
  });
  await api.castBallot("Bob", roundId, { approved: [b.id] });
  await alice.page.goto(`/rounds/${roundId}`);
  await expect(alice.page.getByText(/closes (today|passed)/)).toBeVisible();
  await alice.page.waitForTimeout(4_500);
  // Any read after the deadline closes it (here: the page's own refetch on navigation).
  await alice.page.goto(`/rounds/${roundId}`);
  await expect(alice.page.getByText("closed automatically at the deadline")).toBeVisible({ timeout: 15_000 });
  await expect(alice.page.getByText("We're reading").first()).toBeVisible();
  await expect(alice.page.locator("main .card", { hasText: "We're reading" }).first()).toContainText(`${tag} Due B`);

  // Reading now: meeting date is editable and shows up in the strip.
  await alice.page.goto("/");
  const reading = alice.page.getByTestId("reading-now");
  await reading.getByRole("button", { name: "set a date" }).click();
  await alice.page.getByLabel("Meeting date").fill("2027-02-10T19:30");
  await alice.page.getByLabel("Meeting date").press("Enter");
  await expect(reading).toContainText("Feb 10");
  await expect(alice.page.getByTestId("next-up")).toContainText("meeting Feb 10");
  // Ratings: Alice 4★ with a note, Bob 2★ through the API; both see the average and each other's take.
  const ratings = reading.getByTestId("ratings");
  await ratings.getByRole("radio", { name: "3.5 stars" }).click();
  await expect(ratings).toContainText("You: 3.5★ · Fine and a half");
  await ratings.getByRole("radio", { name: "4 stars" }).click();
  await expect(ratings).toContainText("You: 4★ · Liked it");
  await expect(alice.page.getByRole("status")).toContainText("Rated");
  await ratings.getByRole("button", { name: "add a note" }).click();
  await alice.page.getByLabel("Rating note").fill("great narrator");
  await alice.page.getByLabel("Rating note").press("Enter");
  await expect(ratings.getByLabel("Everyone's ratings")).toContainText("“great narrator”");
  await api.rateBook("Bob", b.id, 2.5, "too long");
  await expect(ratings.getByLabel("Everyone's ratings")).toContainText("Bob", { timeout: 10_000 });
  await expect(ratings.getByLabel("Everyone's ratings")).toContainText("“too long”");
  await expect(ratings.getByTestId("rating-summary")).toContainText("3.3");
  await expect(ratings.getByLabel("Everyone's ratings")).toContainText("2.5★");
  await expect(alice.page.getByTestId("next-up")).toContainText("3.3★ so far");
  await ratings.getByRole("button", { name: "clear" }).click();
  await expect(ratings).toContainText("Rate it");
  await expect(ratings.getByTestId("rating-summary")).toContainText("2.5");

  // Only one nomination left (Alice's) → "Start the next vote" is not offered until two are lined up.
  await expect(reading.getByRole("link", { name: "Start the next vote" })).toHaveCount(0);
  await api.nominate("Carol", { title: `${tag} Due C` });
  await expect(reading.getByRole("link", { name: "Start the next vote" })).toBeVisible({ timeout: 10_000 });
  await api.removeBook("Alice", a.id);
  await api.unpick(b.id);
  await api.removeBook("Bob", b.id);
  await leave(alice);
});

test("first-run explainer, theme toggle and the mobile tab bar", async ({ browser }) => {
  const context = await browser.newContext({ viewport: { width: 390, height: 844 } });
  const page = await context.newPage();
  await page.goto("/");
  await page.getByLabel("Your name").fill("Mobile Mia");
  await page.getByRole("button", { name: "That's me" }).click();
  const intro = page.getByTestId("first-run");
  await expect(intro).toContainText("How this works");
  await intro.getByRole("button", { name: "Got it" }).click();
  await expect(intro).toHaveCount(0);
  await page.reload();
  await expect(page.getByTestId("first-run")).toHaveCount(0);

  // Bottom tabs on a phone; the top links are hidden.
  const tabs = page.getByRole("navigation", { name: "Sections" });
  await expect(tabs).toBeVisible();
  await expect(page.locator("header").getByRole("link", { name: "Explore" })).toBeHidden();
  await tabs.getByRole("link", { name: "History" }).click();
  await expect(page).toHaveURL(/\/history$/);

  // Theme switch persists (headless Chromium prefers light, so start from whatever the system gave).
  await page.getByRole("link", { name: "Who am I" }).click();
  const before = await page.locator("html").getAttribute("data-theme");
  const other = before === "light" ? "dark" : "light";
  await page.getByRole("button", { name: "Toggle theme" }).click();
  await expect(page.locator("html")).toHaveAttribute("data-theme", other);
  await page.reload();
  await expect(page.locator("html")).toHaveAttribute("data-theme", other);
  await page.getByRole("button", { name: "Toggle theme" }).click();
  await expect(page.locator("html")).toHaveAttribute("data-theme", before!);
  await context.close();
});
