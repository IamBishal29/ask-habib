import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /* config options here */
  cacheComponents: true,
  partialPrefetching: true,
  // Read from disk at runtime, so Vercel must bundle them. Raw CVs must never ship.
  outputFileTracingIncludes: {
    "/": ["./knowledge/*.yaml", "./knowledge/notes/*.md"],
    "/resume": ["./knowledge/*.yaml", "./knowledge/notes/*.md"],
    "/jd-match": ["./knowledge/*.yaml", "./knowledge/notes/*.md"],
    "/api/chat": ["./knowledge/*.yaml", "./knowledge/notes/*.md", "./prompts/*.md"],
    "/api/jd-match": ["./knowledge/*.yaml", "./knowledge/notes/*.md", "./prompts/*.md"],
  },
  outputFileTracingExcludes: {
    "/*": ["./knowledge/source/**/*", "./knowledge/**/*.draft.*"],
  },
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
