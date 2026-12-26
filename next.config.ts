import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  images: {
    remotePatterns: [
      { protocol: "https", hostname: "images.unsplash.com" },
      { protocol: "https", hostname: "res.cloudinary.com" },
      { protocol: "https", hostname: "upload.wikimedia.org" },
    ],
  },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
  async rewrites() {
    return [
      {
        source: '/venues/:id/assets/images/:file*',
        destination: '/assets/images/:file*',
      },
      {
        source: '/book/assets/images/:file*',
        destination: '/assets/images/:file*',
      },
    ];
  },
};

export default nextConfig;
