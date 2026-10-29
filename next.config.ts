
import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Allow your device to access Next.js development resources
  allowedDevOrigins: ["192.168.31.81"],

  experimental: {
    agentFeedback: true,
  },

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
