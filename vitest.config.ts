import { defineConfig } from "vitest/config";
import path from "node:path";

export default defineConfig({
  resolve: {
    alias: { "@": path.resolve(import.meta.dirname, "src"), "@shared": path.resolve(import.meta.dirname, "shared") },
  },
  test: {
    environment: "jsdom",
    globals: true,
    include: ["src/**/*.test.{ts,tsx}", "shared/**/*.test.ts", "amplify/**/*.test.ts"],
    setupFiles: ["./vitest.setup.ts"],
    coverage: {
      provider: "v8",
      include: ["shared/**/*.ts", "amplify/functions/**/*.ts", "src/features/**/*.ts"],
      exclude: [
        "**/*.test.*",
        "**/resource.ts",
        "**/handler.ts",
        "**/dynamo.ts",
        "**/publish.ts",
        "**/*Api.ts",
        "**/use*.ts",
      ],
      thresholds: { lines: 90, functions: 90 },
    },
  },
});
