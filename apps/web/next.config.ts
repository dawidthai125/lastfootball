import path from 'node:path';
import type { NextConfig } from 'next';

const isDev = process.env.NODE_ENV === 'development';

/**
 * CSP for foundation shell.
 * Tighten further when auth/CDN/analytics are added (Epic+).
 */
const contentSecurityPolicy = [
  "default-src 'self'",
  `script-src 'self' 'unsafe-inline' https://challenges.cloudflare.com${isDev ? " 'unsafe-eval'" : ''}`,
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob: https:",
  "font-src 'self' data:",
  "connect-src 'self' https://api.lastfootball.pl wss://api.lastfootball.pl https://*.supabase.co wss://*.supabase.co https://*.supabase.in wss://*.supabase.in https://challenges.cloudflare.com",
  'frame-src https://challenges.cloudflare.com',
  // Osadzanie tylko na stronie portfolio TajskiProjects
  "frame-ancestors 'self' https://tajskiprojects.vercel.app https://tajskiprojects.pl https://www.tajskiprojects.pl",
  "base-uri 'self'",
  "form-action 'self'",
  "object-src 'none'",
].join('; ');

const securityHeaders = [
  { key: 'X-DNS-Prefetch-Control', value: 'on' },
  { key: 'X-Content-Type-Options', value: 'nosniff' },
  { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
  {
    key: 'Permissions-Policy',
    value: 'camera=(), microphone=(), geolocation=(), interest-cohort=()',
  },
  { key: 'Content-Security-Policy', value: contentSecurityPolicy },
];

const nextConfig: NextConfig = {
  // Contabo runs the self-contained server (node server.js, deploy-contabo.yml).
  ...(process.env.LF_STANDALONE === '1'
    ? { output: 'standalone' as const, outputFileTracingRoot: path.join(__dirname, '../..') }
    : {}),
  // Set only by deploy.yml: a prebuilt deploy has no Vercel build, so Skew Protection needs our own
  // id. deploy.yml tells Vercel the same id, because Next does it itself only from 16.2.
  deploymentId: process.env.LF_DEPLOYMENT_ID || undefined,
  transpilePackages: ['@lastfootball/lfe', '@lastfootball/domain'],
  poweredByHeader: false,
  async headers() {
    return [
      {
        source: '/:path*',
        headers: securityHeaders,
      },
    ];
  },
};

export default nextConfig;
