import { expect, type Browser, type BrowserContext, type Page } from "@playwright/test";

export const TAG = "[e2e]";
/** Unique per test so parallel-safe titles never collide and cleanup can find them. */
export const stamp = (): string => `${TAG} ${Date.now().toString(36)}`;

export type Player = { name: string; context: BrowserContext; page: Page };

/** A fresh browser profile that has typed its name once. */
export async function join(browser: Browser, name: string, path = "/"): Promise<Player> {
  const context = await browser.newContext();
  // Every test player has seen the intro; one test covers it explicitly.
  await context.addInitScript(() => localStorage.setItem("what2read.seen-intro", "1"));
  const page = await context.newPage();
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto(path);
  await page.getByLabel("Your name").fill(name);
  await page.getByRole("button", { name: "That's me" }).click();
  await expect(page.getByRole("link", { name: "Who am I" }).locator(".truncate")).toHaveText(name);
  expect(errors, "no uncaught page errors while joining").toEqual([]);
  return { name, context, page };
}

export async function leave(...players: Player[]): Promise<void> {
  for (const p of players) await p.context.close();
}

/** Add a book by hand through the UI, into the suggestion bin (default) or as the nomination. */
export async function nominateManual(
  page: Page,
  title: string,
  opts: { authors?: string; note?: string; lane?: "vote" | "bin" } = {},
): Promise<void> {
  await page.goto("/nominate");
  await page.getByText("Not on Hardcover? Add it by hand").click();
  await page.locator("form input").first().fill(title);
  await page.getByPlaceholder("Comma-separated").fill(opts.authors ?? "Test Author");
  if (opts.note) await page.getByPlaceholder("Pitch it in a sentence").fill(opts.note);
  if (opts.lane === "vote") await page.getByRole("button", { name: /^Line up for the vote/ }).click();
  else await page.getByRole("button", { name: "Add to the suggestion bin" }).click();
  await expect(page.getByRole("heading", { name: title, exact: true })).toBeVisible();
}

/** A shelf card by title, wherever it sits (hero, nominations, bin, reading-now). */
export const card = (page: Page, title: string) => page.locator("main .card", { hasText: title }).first();

/** The top-nav link (the mobile tab bar duplicates the names). */
export const navLink = (page: Page, name: string) => page.locator("header").getByRole("link", { name, exact: true });

/** Round cards in lists (the floating vote bar is also an `a.card`). */
export const roundCard = (page: Page, title: string) => page.locator("main a.card", { hasText: title });

/** In a ranked ballot, the "still to place" button for a title (ranked rows aren't buttons). */
export const placeNext = (page: Page, title: string) => page.locator("ul").getByRole("button", { name: title });

/** Opens the collapsed close panel on a round page. */
export async function openClosePanel(page: Page): Promise<void> {
  const closeBtn = page.getByRole("button", { name: "Close…" });
  if (await closeBtn.isVisible()) await closeBtn.click();
  await expect(page.getByRole("heading", { name: "Close the round" })).toBeVisible();
}

/** Start a round over exactly the given book titles (deselecting everything else on the shelf). */
export async function startRound(
  page: Page,
  opts: { title: string; method: "Approval" | "Ranked choice" | "10 points"; secret: boolean; books: string[] },
): Promise<string> {
  await page.goto("/rounds/new");
  await expect(page.getByText("Nominations in this round")).toBeVisible();
  await page.getByLabel("Round name").fill(opts.title);
  await page.getByText(opts.method, { exact: true }).click();
  const secret = page.getByLabel(/Secret ballot/);
  if ((await secret.isChecked()) !== opts.secret) await secret.click();
  // Default = every book on the shelf is selected; make the selection exactly ours.
  const cards = page.locator("section button.card");
  for (const title of opts.books) await expect(cards.filter({ hasText: title })).toBeVisible();
  const n = await cards.count();
  for (let i = 0; i < n; i++) {
    const card = cards.nth(i);
    const heading = (await card.getByRole("heading").textContent()) ?? "";
    const wanted = opts.books.includes(heading);
    const selected = (await card.getAttribute("class"))?.includes("ring-2") ?? false;
    if (wanted !== selected) await card.click();
  }
  await expect(page.getByText(`(${opts.books.length} picked)`)).toBeVisible();
  await page.getByRole("button", { name: "Open voting" }).click();
  await expect(page.getByRole("heading", { name: opts.title, exact: true })).toBeVisible();
  const id = page.url().split("/rounds/")[1];
  if (!id) throw new Error("no round id in url");
  return id;
}

export const toast = (page: Page) => page.getByRole("alert");

/** Poll the API until the predicate holds (the UI is optimistic; the server may lag a click). */
export async function eventually(check: () => Promise<boolean>, what: string, ms = 15_000): Promise<void> {
  const until = Date.now() + ms;
  while (Date.now() < until) {
    if (await check()) return;
    await new Promise((r) => setTimeout(r, 300));
  }
  throw new Error(`timed out waiting for ${what}`);
}
