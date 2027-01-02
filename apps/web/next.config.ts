import type { NextConfig } from 'next';

const config: NextConfig = {
  output: 'standalone',
  devIndicators: false,
  transpilePackages: ['@senfonline/design-tokens', '@senfonline/i18n', '@senfonline/api-client'],
  async rewrites() {
    return [{ source: '/api/v1/:path*', destination: `${process.env.API_ORIGIN ?? 'http://localhost:8080'}/api/v1/:path*` }];
  },
};

export default config;
