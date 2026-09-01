import { NextResponse, type NextRequest } from 'next/server'

/**
 * Two jobs, host-scoped first.
 *
 * ADMIN HOST. xtx.somossha.me and somossha.me are the same Vercel deployment;
 * Next's own routing is host-blind. This is the one place that isn't: on the
 * admin host, every path is rewritten under /xtx (app/xtx/**, its own root
 * layout, no [lang]). On the public host, /xtx/** 404s outright, so the admin
 * tree is unreachable through the public domain even though the files ship in
 * the same build. Neither host falls through to the language routing below.
 *
 * LANGUAGE ROUTING. Bengali is the product, not a translation of it, so it
 * keeps the clean URLs: somossha.me/report, not somossha.me/bn/report. English
 * is prefixed.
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

const ADMIN_HOST = 'xtx.somossha.me'
const isAdminHost = (host: string): boolean =>
  host === ADMIN_HOST || host.startsWith('xtx.localhost')

export default function proxy(req: NextRequest) {
  const host = req.headers.get('host') ?? ''
  const { pathname } = req.nextUrl

  if (isAdminHost(host)) {
    // Guards against a direct hit on the already-prefixed internal path,
    // which would otherwise double up to /xtx/xtx/....
    if (pathname === '/xtx' || pathname.startsWith('/xtx/')) {
      return new NextResponse('Not found', { status: 404 })
    }
    const url = req.nextUrl.clone()
    url.pathname = pathname === '/' ? '/xtx' : `/xtx${pathname}`
    return NextResponse.rewrite(url)
  }

  // The admin tree exists in this same build but must never answer on the
  // public host, even by someone guessing the path.
  if (pathname === '/xtx' || pathname.startsWith('/xtx/')) {
    return new NextResponse('Not found', { status: 404 })
  }

  if (pathname === '/en' || pathname.startsWith('/en/')) {
    return NextResponse.next()
  }

  // Routes that are not pages and have no language. The matcher below excludes
  // anything with a file extension, which already covers /robots.txt,
  // /sitemap.xml and the /data/*.csv downloads, but /hit has no extension and
  // was being rewritten to /bn/hit, a route that does not exist. It answered
  // 404 to every beacon and the visit table stayed empty while the endpoint
  // itself was perfectly healthy.
  if (pathname === '/hit') return NextResponse.next()

  // /data/<set> is the same trap one step later. The comment above says the
  // extension rule "already covers the /data/*.csv downloads", and it does --
  // but app/data/[set]/route.ts strips an OPTIONAL .csv, so the extensionless
  // /data/districts is a supported form of the same URL, and that form has no
  // dot for the matcher to skip. It was being rewritten to /bn/data/districts,
  // a route that does not exist, so every public export link without .csv on
  // the end answered 404 while the route behind it was healthy. Exactly the
  // /hit bug, found the same way: by asking the live site rather than the code.
  if (pathname === '/data' || pathname.startsWith('/data/')) return NextResponse.next()

  // /api/* is the same trap a third time, and it would have been the most
  // expensive of the three. These are webhook receivers: Resend, ZeptoMail and
  // Cloudflare call them, none of them is a page, and none has a language.
  // Rewritten to /bn/api/... they answer 404 -- and a provider reads 404 as a
  // dead endpoint, retries for a while and then disables the webhook, so the
  // failure is not "one beacon lost" as with /hit but every delivery event and
  // every reply, silently, for as long as nobody checks.
  if (pathname === '/api' || pathname.startsWith('/api/')) return NextResponse.next()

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
