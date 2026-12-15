import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  serverExternalPackages: ["@sparticuz/chromium", "puppeteer-core"],
  images: {
    unoptimized: true,
  },
  outputFileTracingIncludes: {
    "/curriculo.pdf": [
      "./node_modules/@sparticuz/chromium/bin/**/*",
      "./node_modules/@fontsource/tinos/files/**/*",
      "./content/**/*",
    ],
    "/*": ["./content/**/*"],
  },
};

export default nextConfig;
