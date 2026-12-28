import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  images: {
    remotePatterns: [
      {
        protocol: "https",
        hostname: "**.supabase.co",
      },
    ],
  },
  typescript: {
    ignoreBuildErrors: false,
  },
  reactStrictMode: true,
  experimental: {
    // Default is 1MB, which made media uploads above 1MB fail.
    serverActions: { bodySizeLimit: "4.5mb" },
  },
};

export default nextConfig;
