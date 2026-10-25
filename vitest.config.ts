import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    environment: "node",
    include: [
      "tests/unit/**/*.test.ts",
      "tests/unit/**/*.test.tsx",
      "tests/components/**/*.test.tsx",
      "tests/seed/**/*.test.mjs",
    ],
    restoreMocks: true,
  },
});