import type { NextConfig } from 'next';
import { dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const nextConfig: NextConfig = {
  poweredByHeader: false,
  reactStrictMode: true,
  // This project lives inside a larger workspace that has its own lockfile.
  turbopack: {
    root: dirname(fileURLToPath(import.meta.url)),
  },
  // Type checking is a separate CI step (`npm run typecheck`), which keeps the
  // production build fast and avoids spawning a second compiler process.
  typescript: {
    ignoreBuildErrors: true,
  },
};

export default nextConfig;
