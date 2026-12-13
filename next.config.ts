import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Every page is rendered in the browser, so the build is plain static files
  // (written to out/). A Cloudflare Worker serves them, and is the API too.
  output: "export",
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
