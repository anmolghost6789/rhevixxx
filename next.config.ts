import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  poweredByHeader: false,
  experimental: {
    // Two root layouts (site and /talent) need a global 404 page.
    globalNotFound: true,
    // Resume uploads in /talent forms (4 MB files plus fields).
    serverActions: { bodySizeLimit: "6mb" },
  },
  // The candidate portal moved into the site design; keep old links (and emails) working.
  async redirects() {
    return [{ source: "/talent/portal", destination: "/careers/portal", permanent: true }];
  },
  async headers() {
    return [{
      source: "/(.*)",
      headers: [
        { key: "X-Content-Type-Options", value: "nosniff" },
        { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
        { key: "X-Frame-Options", value: "SAMEORIGIN" },
        { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
      ],
    }];
  },
};

export default nextConfig;
