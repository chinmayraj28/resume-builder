import type { NextConfig } from 'next';

const config: NextConfig = {
  // StrictMode double-invokes effects in dev, which breaks one-shot gsap.from()
  // entrance animations (they capture opacity:0 as the baseline and get stuck).
  reactStrictMode: false,
  // Keep puppeteer + its Chromium out of the bundle; run it as a real node dep.
  serverExternalPackages: ['puppeteer'],
};

export default config;
