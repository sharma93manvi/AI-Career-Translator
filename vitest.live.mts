// Live runs against the real Claude API: npm run test:live  (reads ANTHROPIC_API_KEY from .env.local)
import path from "node:path";
import { loadEnv } from "vite";
import { defineConfig } from "vitest/config";

export default defineConfig({
  resolve: {
    alias: {
      "@": path.resolve(import.meta.dirname, "src"),
      "server-only": path.resolve(import.meta.dirname, "tests/server-only-stub.ts"),
    },
  },
  test: {
    include: ["tests/live/**/*.live.ts"],
    env: loadEnv("", process.cwd(), ""),
    testTimeout: 600_000,
    reporters: ["verbose"],
  },
});
