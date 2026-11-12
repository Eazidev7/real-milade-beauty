import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Static export for cPanel/shared hosting — the PHP API in
  // public/api/ is copied into the out/ folder alongside the site.
  output: "export",
  trailingSlash: true,
  images: { unoptimized: true },
  turbopack: {
    root: __dirname,
  },
  // Dev only: proxy /api to the local PHP server so the storefront
  // and API are same-origin (same as production on cPanel).
  // Ignored by `next build` (static export).
  async rewrites() {
    return {
      beforeFiles: [
        {
          source: "/api/:path*",
          destination: "http://127.0.0.1:8000/api/:path*",
        },
      ],
    };
  },
};

export default nextConfig;
