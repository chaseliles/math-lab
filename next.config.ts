import type { NextConfig } from "next";

const basePath = process.env.NEXT_PUBLIC_BASE_PATH ?? "";

const nextConfig: NextConfig = {
  basePath,
  env: {
    NEXT_PUBLIC_BASE_PATH: basePath,
  },
  // Faster client bundles for large UI deps
  experimental: {
    optimizePackageImports: ["recharts", "katex", "react-markdown"],
  },
  // PDF extraction (unpdf / pdfjs) should not be bundled for the client
  serverExternalPackages: ["unpdf", "@napi-rs/canvas", "pngjs"],
  transpilePackages: ["mathlive"],
  // Slightly leaner production output
  poweredByHeader: false,
};

export default nextConfig;
