import type { NextConfig } from "next";
import pkg from "./package.json";

const nextConfig: NextConfig = {
  reactStrictMode: true,
  eslint: { ignoreDuringBuilds: true },
  // the splash reads the version from the project, never a hand-typed string
  env: { NEXT_PUBLIC_APP_VERSION: pkg.version },
};

export default nextConfig;
