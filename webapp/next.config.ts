import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  turbopack: {
    root: process.cwd(),
  },
  // Keep old bookmarks and the existing GitHub OAuth callback valid.
  // Legacy extension API requests continue to use their original hostname.
  async redirects() {
    return ["/", "/dashboard", "/settings", "/auth/extension", "/auth/signin", "/api/auth/callback/github"].map(path => ({
      source: path,
      has: [{ type: "host" as const, value: "lctracker-webapp\\.vercel\\.app" }],
      destination: "https://leetcodeagain.vercel.app" + path,
      permanent: false,
    }));
  },
  images: {
    remotePatterns: [
      { protocol: "https", hostname: "lh3.googleusercontent.com" },
    ],
  },
};

export default nextConfig;
