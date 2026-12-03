/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,

  // Nothing is gained by telling every caller which framework this is.
  poweredByHeader: false,

  // Pin the workspace root: an unrelated package-lock.json in the home folder
  // otherwise makes Turbopack guess at it and warn.
  turbopack: { root: import.meta.dirname },

  async headers() {
    return [
      {
        source: '/:path*',
        headers: [
          { key: 'x-content-type-options', value: 'nosniff' },
          { key: 'x-frame-options', value: 'DENY' },
          { key: 'referrer-policy', value: 'no-referrer' },
          // This page needs no device access, so it asks for none.
          {
            key: 'permissions-policy',
            value: 'camera=(), microphone=(), geolocation=(), interest-cohort=()',
          },
          // Ignored over plain HTTP, so it is harmless locally and correct once
          // the page is deployed behind TLS.
          {
            key: 'strict-transport-security',
            value: 'max-age=31536000; includeSubDomains',
          },
        ],
      },
    ];
  },
};

export default nextConfig;
