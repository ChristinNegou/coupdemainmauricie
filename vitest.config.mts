import path from "node:path";
import { defineConfig } from "vitest/config";

export default defineConfig({
  resolve: {
    alias: { "@": path.resolve(import.meta.dirname) },
  },
  test: {
    include: ["tests/unit/**/*.test.ts"],
    environment: "node",
    coverage: {
      provider: "v8",
      include: ["lib/pricing.ts"],
      // MANUEL §4.1 : logique de prix 100 % testée
      thresholds: { lines: 100, functions: 100, branches: 100, statements: 100 },
    },
  },
});
