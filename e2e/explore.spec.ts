import { expect, test } from "@playwright/test";
import { api, cleanupE2E } from "./api";
import { join, leave, navLink, TAG } from "./players";

test.afterAll(async () => cleanupE2E(TAG));

test("Explore: sections load, filters hold, Nominate pre-fills the form from Hardcover", async ({ browser }) => {
  const alice = await join(browser, "Alice");
  const { page } = alice;
  await navLink(page, "Explore").click();
  await expect(page.getByRole("heading", { name: "Trending now" })).toBeVisible();
  const hits = page.getByTestId("explore-hit");
  await expect(hits.first()).toBeVisible({ timeout: 30_000 });
  expect(await hits.count()).toBeGreaterThan(5);

  await page.getByRole("button", { name: "Highest rated" }).click();
  await expect(page.getByRole("heading", { name: "Highest rated" })).toBeVisible();
  await expect(hits.first()).toBeVisible({ timeout: 30_000 });
  await expect(hits.first()).toContainText("★");

  // Filters: sci-fi audiobooks between 10 and 20 hours. Every card shows a length inside the range.
  await page.getByLabel("Genre").selectOption("Science Fiction");
  await page.getByLabel("Audiobook ≥ hours").fill("10");
  await page.getByLabel("Audiobook ≤ hours").fill("20");
  await expect(page.getByRole("button", { name: /Clear filters \(3\)/ })).toBeVisible();
  // The old list stays on screen until the debounced query returns: poll until every card fits.
  const hours = (l: string): number => Number(/(\d+)h/.exec(l)?.[1] ?? 0);
  await expect
    .poll(
      async () => {
        const lengths = await hits.locator(".chip", { hasText: "🎧" }).allTextContents();
        const n = await hits.count();
        return n > 0 && lengths.length === n && lengths.every((l) => hours(l) >= 10 && hours(l) <= 20);
      },
      { timeout: 30_000, message: "every explore card is a 10–20 h sci-fi audiobook" },
    )
    .toBe(true);

  // Suggest straight from a card: it lands in suggestions and the card says so.
  const first = hits.first();
  const title = (await first.getByRole("heading").textContent())!.trim();
  await first.getByRole("button", { name: "Suggest" }).click();
  await expect(page.getByRole("status")).toContainText(`Suggested “${title}”`, { timeout: 20_000 });
  await expect(first.getByTestId("hit-state")).toHaveText("suggested");
  // Nominate the second: Alice has no nomination yet, so no sheet; then a third asks to swap.
  const second = hits.nth(1);
  const secondTitle = (await second.getByRole("heading").textContent())!.trim();
  await second.getByRole("button", { name: "Nominate" }).click();
  await expect(second.getByTestId("hit-state")).toHaveText("nominated by Alice", { timeout: 20_000 });
  const third = hits.nth(2);
  await third.getByRole("button", { name: "Nominate" }).click();
  const sheet = page.getByRole("dialog", { name: "Swap your nomination?" });
  await expect(sheet).toContainText(secondTitle);
  await sheet.getByRole("button", { name: /^Keep/ }).click();
  await expect(third.getByRole("button", { name: "Nominate" })).toBeVisible();
  await navLink(page, "Now").click();
  await expect(page.getByTestId("slot-hero")).toContainText(secondTitle);
  await expect(page.getByTestId("bin")).toContainText(title);
  // Clean up what this test put on the shelf.
  for (const b of (await api.listBooks()).filter(
    (b) => b.addedBy === "Alice" && [title, secondTitle].includes(b.title),
  )) {
    if (b.nominatedBy) await api.withdraw("Alice", b.id);
    await api.removeBook("Alice", b.id);
  }
  await page.goto("/explore?section=topRated&genre=Science+Fiction&minHours=10&maxHours=20");
  await expect(hits.first()).toBeVisible({ timeout: 30_000 });

  // Search: typing switches the page to Hardcover results; the same filters apply; URL keeps it.
  await page.getByLabel("Search books").fill("andy weir");
  await expect(page.getByRole("heading", { name: "Search: “andy weir”" })).toBeVisible({ timeout: 30_000 });
  await expect(hits.first()).toBeVisible({ timeout: 30_000 });
  await expect(hits.filter({ hasText: "Project Hail Mary" }).first()).toBeVisible();
  await expect(page).toHaveURL(/q=andy\+weir|q=andy%20weir/);
  for (const t of await hits.locator(".chip", { hasText: "🎧" }).allTextContents()) {
    const h = Number(/(\d+)h/.exec(t)?.[1] ?? 0);
    expect(h).toBeGreaterThanOrEqual(10);
    expect(h).toBeLessThanOrEqual(20);
  }
  await page.getByLabel("Search books").fill("");
  await expect(page.getByRole("heading", { name: "Highest rated" })).toBeVisible();

  // Clear filters empties the badge; sections stay usable; empty state shows for impossible filters.
  await page.getByRole("button", { name: /Clear filters/ }).click();
  await expect(page.getByRole("button", { name: "Clear filters", exact: true })).toBeDisabled();
  // Length presets set both bounds at once and toggle off.
  await page.getByRole("button", { name: "Medium 8–14h" }).click();
  await expect(page.getByLabel("Audiobook ≥ hours")).toHaveValue("8");
  await expect(page.getByLabel("Audiobook ≤ hours")).toHaveValue("14");
  await page.getByRole("button", { name: "Medium 8–14h" }).click();
  await expect(page.getByLabel("Audiobook ≥ hours")).toHaveValue("");
  await page.getByLabel("Audiobook ≥ hours").fill("900");
  await expect(page.getByText("Nothing matches those filters")).toBeVisible({ timeout: 30_000 });
  await leave(alice);
});
