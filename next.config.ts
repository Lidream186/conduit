import type { NextConfig } from 'next';
import { dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const nextConfig: NextConfig = {
  poweredByHeader: false,
  reactStrictMode: true,
  // Keep AI-agent helper files out of the project diff.
  agentRules: false,
  experimental: {
    agentUpgrade: false,
  },
  // This project lives inside a larger workspace that has its own lockfile.
  turbopack: {
    root: dirname(fileURLToPath(import.meta.url)),
  },
};

export default nextConfig;
