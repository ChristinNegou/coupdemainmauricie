import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Dossier de compilation séparé pour les tests Playwright (n'écrase pas celui de `pnpm dev`).
  distDir: process.env.NEXT_DIST_DIR || ".next",
  cacheComponents: true,
  partialPrefetching: true,
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
