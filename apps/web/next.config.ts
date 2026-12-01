import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  reactStrictMode: true,
  transpilePackages: ['@equb-edir/shared'],
  poweredByHeader: false,
};

export default nextConfig;
