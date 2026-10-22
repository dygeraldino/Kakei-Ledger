import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /* config options here */
  // Minimal runtime bundle for the multi-stage Dockerfile (.next/standalone).
  output: "standalone",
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
