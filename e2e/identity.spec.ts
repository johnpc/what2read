import { expect, test } from "@playwright/test";
import { api, cleanupE2E } from "./api";
import { join, leave, stamp, TAG } from "./players";

test.beforeEach(async () => cleanupE2E(TAG));
test.afterAll(async () => cleanupE2E(TAG));

test("a name is required, trimmed, remembered on the device and shown in the nav", async ({ page }) => {
  await page.goto("/");
  const submit = page.getByRole("button", { name: "That's me" });
  await expect(submit).toBeDisabled();
  await page.getByLabel("Your name").fill("   ");
  await expect(submit).toBeDisabled();
  await page.getByLabel("Your name").fill("  Alice   Reader ");
  await submit.click();
  await expect(page.getByRole("link", { name: "Who am I" }).locator(".truncate")).toHaveText("Alice Reader");
  await page.reload();
  await expect(page.getByRole("link", { name: "Who am I" }).locator(".truncate")).toHaveText("Alice Reader");
  await expect(page.getByTestId("slot-hero")).toBeVisible();
});

test("forgetting the device asks again and offers the previous name; switching works from /who", async ({ page }) => {
  await page.goto("/");
  await page.getByLabel("Your name").fill("Alice");
  await page.getByRole("button", { name: "That's me" }).click();
  await page.getByRole("link", { name: "Who am I" }).click();
  await expect(page.getByText("Voting as")).toBeVisible();
  await page.getByLabel("Another name").fill("Bob");
  await page.getByRole("button", { name: "Switch" }).click();
  await expect(page.getByRole("link", { name: "Who am I" }).locator(".truncate")).toHaveText("Bob");
  // recent names (this device) are offered back
  await expect(page.getByRole("button", { name: "Alice", exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Forget this device" }).click();
  await expect(page.getByRole("heading", { name: "Who are you?" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Bob", exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Alice", exact: true }).click();
  await expect(page.getByRole("link", { name: "Who am I" }).locator(".truncate")).toHaveText("Alice");
});

test("names already seen in the data are offered to a brand-new device", async ({ browser }) => {
  const title = `${stamp()} known-name book`;
  const book = await api.nominate("Zed Known", { title });
  const fresh = await browser.newContext();
  const page = await fresh.newPage();
  await page.goto("/");
  await expect(page.getByRole("button", { name: "Zed Known" })).toBeVisible();
  await page.getByRole("button", { name: "Zed Known" }).click();
  await expect(page.getByRole("link", { name: "Who am I" }).locator(".truncate")).toHaveText("Zed Known");
  await fresh.close();
  await api.removeBook("Zed Known", book.id);
});

test("a deep link to a round asks for a name first, then shows the round", async ({ browser }) => {
  const tag = stamp();
  const a = await api.nominate("Alice", { title: `${tag} deep A` });
  const b = await api.nominate("Bob", { title: `${tag} deep B` });
  const alice = await join(browser, "Alice");
  await alice.page.goto("/rounds/new");
  await alice.page.getByLabel("Round name").fill(`${tag} deep round`);
  await alice.page.getByRole("button", { name: "Open voting" }).click();
  await expect(alice.page.getByRole("heading", { name: `${tag} deep round`, exact: true })).toBeVisible();
  const url = alice.page.url();

  const context = await browser.newContext();
  const page = await context.newPage();
  await page.goto(url);
  await expect(page.getByRole("heading", { name: "Who are you?" })).toBeVisible();
  await page.getByLabel("Your name").fill("Dana");
  await page.getByRole("button", { name: "That's me" }).click();
  await expect(page.getByRole("heading", { name: `${tag} deep round`, exact: true })).toBeVisible();
  await expect(page.getByText("Your ballot")).toBeVisible();
  await context.close();
  await leave(alice);
  await api.deleteRound("Alice", url.split("/rounds/")[1]!);
  await api.removeBook("Alice", a.id);
  await api.removeBook("Bob", b.id);
});
