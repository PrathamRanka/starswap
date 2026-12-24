import type { NextConfig } from "next";

const backendOrigin =
  process.env.BACKEND_ORIGIN ||
  (process.env.NODE_ENV === "production"
    ? "https://starswap-production.up.railway.app"
    : "http://localhost:5000");

const nextConfig: NextConfig = {
  images: {
    remotePatterns: [
      {
        protocol: 'https',
        hostname: 'avatars.githubusercontent.com',
      },
    ],
  },
  async rewrites() {
    return [
      {
        source: '/api/:path*',
        destination: `${backendOrigin.replace(/\\/$/, '')}/api/v1/:path*`,
      },
    ];
  },
};

export default nextConfig;
