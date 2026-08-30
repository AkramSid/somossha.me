import type { NextConfig } from 'next'

/**
 * The Supabase origin is needed in CSP for two things: signed evidence URLs
 * (img-src) and the realtime websocket used by the live presence counter
 * (connect-src). Read at build time from the public env var.
 */
const SUPABASE = process.env.NEXT_PUBLIC_SUPABASE_URL ?? ''
const SUPABASE_WS = SUPABASE.replace(/^https:/, 'wss:')

/**
 * Content Security Policy.
 *
 * script-src carries 'unsafe-inline' and that is a deliberate, documented
 * trade-off rather than an oversight. Next's App Router injects inline bootstrap
 * and hydration scripts; the strict alternative is a per-request nonce issued
 * from middleware, which forces every page to render dynamically and gives up
 * the ISR caching that keeps this site standing during a traffic spike. For a
 * site whose pages are almost entirely server-rendered text with no user-supplied
 * HTML, React's own escaping is doing the heavy lifting against XSS.
 *
 * Everything else is locked down: no framing, no plugins, no base-tag hijack,
 * forms may only post to this origin.
 */
const csp = [
  "default-src 'self'",
  "script-src 'self' 'unsafe-inline'",
  "style-src 'self' 'unsafe-inline'",
  // data: and blob: are needed for client-side image previews before upload
  `img-src 'self' data: blob:${SUPABASE ? ' ' + SUPABASE : ''}`,
  "font-src 'self'",                       // next/font self-hosts at build time
  `connect-src 'self'${SUPABASE ? ` ${SUPABASE} ${SUPABASE_WS}` : ''}`,
  "media-src 'self'",
  "object-src 'none'",
  "frame-ancestors 'none'",
  "base-uri 'none'",
  "form-action 'self'",
  "upgrade-insecure-requests",
].join('; ')

const nextConfig: NextConfig = {
  // A stray package-lock.json in the home directory otherwise wins root inference.
  turbopack: { root: __dirname },

  // The evidence watermark reads a font off disk at runtime (see lib/evidence.ts).
  // Nothing imports the file, so the tracer cannot see it and the serverless
  // bundle would ship without it, which is the tofu-box bug over again. Traced
  // for every route rather than the three that upload, because the cost is 15 KB
  // and the failure is silent.
  // outreach/tracker.json is read at runtime by the admin dashboard's
  // outreach stats (lib/model/admin-stats.ts), the same way the watermark
  // font above is: nothing imports it, so the tracer cannot see it either.
  outputFileTracingIncludes: { '/**': ['./assets/fonts/**', './outreach/*.json'] },

  // Advertising the framework and version tells an attacker which CVEs to try.
  poweredByHeader: false,

  async headers() {
    return [{
      source: '/:path*',
      headers: [
        { key: 'Content-Security-Policy', value: csp },
        // Two years, subdomains included. ops mail and the Resend return-path
        // live on subdomains, so leaving them out would be a real gap.
        { key: 'Strict-Transport-Security', value: 'max-age=63072000; includeSubDomains; preload' },
        { key: 'X-Content-Type-Options', value: 'nosniff' },
        { key: 'X-Frame-Options', value: 'DENY' },
        // Report URLs must not leak to a government site the reader clicks through to.
        { key: 'Referrer-Policy', value: 'no-referrer' },
        { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=(), payment=(), usb=(), interest-cohort=()' },
        { key: 'Cross-Origin-Opener-Policy', value: 'same-origin' },
        { key: 'Cross-Origin-Resource-Policy', value: 'same-origin' },
        { key: 'X-DNS-Prefetch-Control', value: 'off' },
      ],
    }]
  },
}

export default nextConfig
