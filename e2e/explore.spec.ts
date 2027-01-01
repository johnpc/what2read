import { expect, test } from "@playwright/test";
import { cleanupE2E } from "./api";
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

  // Nominate from a hit lands on the pre-filled form.
  const first = hits.first();
  const title = (await first.getByRole("heading").textContent())!.trim();
  await first.getByRole("link", { name: "Nominate" }).click();
  await expect(page.getByText("From Hardcover")).toBeVisible({ timeout: 25_000 });
  await expect(page.getByLabel("Title")).toHaveValue(title);
  await expect(page.getByRole("button", { name: "Add to the suggestion bin" })).toBeVisible();

  // Search: typing switches the page to Hardcover results; the same filters apply; URL keeps it.
  await page.goBack();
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
