import { defineConfig, devices } from "@playwright/test";

/**
 * End-to-end tests run against a REAL backend (the sandbox in amplify_outputs.json) through a
 * production build (`vite preview`), with several players in separate browser contexts. Data is namespaced by a
 * per-run tag and cleaned up through the API, so the sandbox stays tidy.
 */
export default defineConfig({
  testDir: "./e2e",
  globalSetup: "./e2e/global-setup.ts",
  fullyParallel: false,
  workers: 1,
  retries: process.env.CI ? 1 : 0,
  timeout: 150_000,
  expect: { timeout: 15_000 },
  reporter: [["list"], ["html", { open: "never" }]],
  use: {
    baseURL: "http://localhost:5180",
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
    ...devices["Desktop Chrome"],
  },
  // A production build served by `vite preview`: the dev server re-optimises dependencies and
  // reloads pages mid-test when it meets a new module, which wiped filters and killed clicks.
  webServer: {
    command: "npm run build && npx vite preview --port 5180 --strictPort",
    url: "http://localhost:5180",
    reuseExistingServer: false,
    timeout: 180_000,
  },
});
