import type { NextConfig } from "next";
import pkg from "./package.json";

const nextConfig: NextConfig = {
  reactStrictMode: true,
  eslint: { ignoreDuringBuilds: true },
  // the splash reads the version from the project, never a hand-typed string
  env: { NEXT_PUBLIC_APP_VERSION: pkg.version },
  // photos are served at the width the phone asks for, in the smallest format it takes
  images: { formats: ["image/avif", "image/webp"], deviceSizes: [390, 430, 640, 828, 1080], imageSizes: [44, 52, 62, 64, 70, 92, 140] },
};

export default nextConfig;
