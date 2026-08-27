import { NextResponse, type NextRequest } from 'next/server'

/**
 * Language routing.
 *
 * Bengali is the product, not a translation of it, so it keeps the clean URLs:
 * somossha.me/report, not somossha.me/bn/report. English is prefixed.
 *
 * A rewrite rather than a redirect. Every page lives under app/[lang], and an
 * unprefixed request is rewritten to the bn segment internally, so the reader's
 * address bar keeps the short form and there is no extra round trip on the most
 * common request on the site.
 *
 * /bn/* is redirected to the unprefixed form so one page cannot be reached at two
 * URLs. Two live addresses for the same content splits inbound links and, once
 * the site is indexed, splits its search ranking too.
 *
 * Named `proxy.ts`, not `middleware.ts`: Next 16 deprecated the middleware file
 * convention and warns on every dev boot until the rename is done. Same runtime,
 * same matcher, default export instead of a named one.
 */
export default function proxy(req: NextRequest) {
  const { pathname } = req.nextUrl

  if (pathname === '/en' || pathname.startsWith('/en/')) {
    return NextResponse.next()
  }

  if (pathname === '/bn' || pathname.startsWith('/bn/')) {
    const url = req.nextUrl.clone()
    url.pathname = pathname.slice(3) || '/'
    return NextResponse.redirect(url, 308)
  }

  const url = req.nextUrl.clone()
  url.pathname = `/bn${pathname === '/' ? '' : pathname}`
  return NextResponse.rewrite(url)
}

export const config = {
  // Everything except Next's own assets and any path with a file extension,
  // which covers /icon.svg, /email-header.png and /favicon.ico.
  matcher: ['/((?!_next/static|_next/image|.*\\..*).*)'],
}
