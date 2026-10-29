import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /* config options here */
  // Minimal runtime bundle for the multi-stage Dockerfile (.next/standalone).
  output: "standalone",
  // Keep rendered pages of dynamic routes in the browser for five minutes, so
  // switching between Resumen, Movimientos or Métricas is served from the
  // client cache instead of querying Supabase again. Every write path is a
  // server action that calls revalidatePath, which busts this cache, and the
  // refresh button in the shell forces it manually.
  experimental: {
    staleTimes: {
      dynamic: 300,
    },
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
