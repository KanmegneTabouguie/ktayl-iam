import type { NextConfig } from "next";

// The frontend calls the backend same-origin as `/api/*` (BFF pattern + the OIDC session cookie). A
// server-side rewrite proxies `/api/*` to the real backend so the browser stays single-origin (the cookie
// lands on the frontend's origin). Destination is env-driven:
//   • prod (Vercel): BACKEND_API_ORIGIN = https://iam.kanmegne.com (default below)
//   • local dev:     set BACKEND_API_ORIGIN=http://localhost:3000 in .env.local
const backend = process.env.BACKEND_API_ORIGIN ?? "https://iam.kanmegne.com";

const nextConfig: NextConfig = {
  // Standalone output → minimal, self-contained server bundle for the container image.
  output: "standalone",
  async rewrites() {
    return [{ source: "/api/:path*", destination: `${backend}/api/:path*` }];
  },
};

export default nextConfig;
