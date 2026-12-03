import type { NextConfig } from 'next';

const apiUpstreamUrl = (process.env.API_UPSTREAM_URL ?? 'http://localhost:4000').replace(
  /\/+$/,
  '',
);

const nextConfig: NextConfig = {
  ...(process.env.NEXT_OUTPUT_STANDALONE === 'true' ? { output: 'standalone' } : {}),
  transpilePackages: ['@atmos/shared'],
  async rewrites() {
    return [
      {
        source: '/api/v1/:path*',
        destination: `${apiUpstreamUrl}/api/v1/:path*`,
      },
    ];
  },
};

export default nextConfig;
