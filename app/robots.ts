import type { MetadataRoute } from 'next'

/**
 * WHAT MUST NEVER BE CRAWLED, and why each one is here.
 *
 *   /reply/       every URL under it carries a single-use bearer token that lets
 *                 the holder publish a reply in a government office's name. A
 *                 crawler fetching one does not burn it, since the page is a GET
 *                 and the token is spent on submit, but the URL would then sit
 *                 in a log, a cache and possibly an index. This is the important
 *                 line in this file.
 *   /data/        the keyed CSV routes. They 404 without the key, so this is
 *                 tidiness rather than protection, but a crawler hammering them
 *                 is pure cost to a project that pays for its own bandwidth.
 *   *print        the same content as the page it belongs to.
 *   /track        a lookup form with nothing to index, and the one endpoint on
 *                 the site that can confirm a given email filed a given report.
 *
 * Everything else is open on purpose. A public ledger that search engines cannot
 * read is a private ledger with extra steps.
 */
export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      {
        userAgent: '*',
        allow: '/',
        disallow: ['/reply/', '/en/reply/', '/data/', '/track', '/en/track', '/*/print'],
      },
    ],
    sitemap: 'https://somossha.me/sitemap.xml',
    host: 'https://somossha.me',
  }
}
