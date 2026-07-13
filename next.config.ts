import type { NextConfig } from 'next';

const config: NextConfig = {
  // Allow reading filesystem in route handlers
  serverExternalPackages: [],
};

export default config;
