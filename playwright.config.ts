import { defineConfig, devices } from "@playwright/test";

/**
 * End-to-end tests run against a REAL backend (the sandbox in amplify_outputs.json) through the
 * Vite dev server, with several players in separate browser contexts. Data is namespaced by a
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
    baseURL: "http://localhost:5179",
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
    ...devices["Desktop Chrome"],
  },
  webServer: {
    command: "npx vite --port 5179 --strictPort",
    url: "http://localhost:5179",
    reuseExistingServer: true,
    timeout: 60_000,
  },
});
