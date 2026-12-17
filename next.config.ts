import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Docker build (Contabo) uses a self-contained server: NEXT_OUTPUT=standalone.
  output: process.env.NEXT_OUTPUT === "standalone" ? "standalone" : undefined,
  poweredByHeader: false,
  async headers() {
    return [{
      source: "/:path*",
      headers: [
        { key: "X-Content-Type-Options", value: "nosniff" },
        { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
        { key: "X-Frame-Options", value: "SAMEORIGIN" },
      ],
    }];
  },
  async redirects() {
    return [
      { source: "/academy", destination: "/coaching", permanent: true },
      { source: "/academy/courses/:path*", destination: "/coaching", permanent: true },
      { source: "/academy/coaching", destination: "/coaching", permanent: true },
      { source: "/academy/ebooks/:path*", destination: "/ebooks", permanent: true },
      { source: "/study-in-kenya", destination: "/travel", permanent: true },
    ];
  },
};

export default nextConfig;
