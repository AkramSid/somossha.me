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

// OPERATOR DEVICES SEE BOTH REGIONS. Everyone else is forced to their own: a
// US reader gets the US version and nothing else, everyone else gets the
// Bangladesh version and nothing else.
//
// The strict force is IP-based, so it is only as strict as the geo lookup on
// the visitor's egress address: Vercel supplies `x-vercel-ip-country` from the
// request IP, and a reader behind a VPN is binned by the VPN's exit. That is
// the same limit every geo-fenced product lives with.
//
// This is a real hole in the fence, so it is kept short and watchable: the
// operator's laptop and phone, and localhost in dev (where the geo header does
// not exist). It lives in ONE named constant, not scattered through the file.
const REGION_ALLOWLIST = new Set([
  '74.73.82.114', '170.176.240.48',
  '168.149.146.182', '168.149.142.233', '168.149.151.232',
])
const isAllowlisted = (req: NextRequest): boolean => {
  const country = req.headers.get('x-vercel-ip-country')
  if (!country) return true // dev: no geo header, treat as the operator
  const fwd = req.headers.get('x-forwarded-for') ?? ''
  const ip = fwd.split(',')[0]?.trim() || req.headers.get('x-real-ip') || ''
  return REGION_ALLOWLIST.has(ip)
}
const isUS = (req: NextRequest): boolean =>
  req.headers.get('x-vercel-ip-country') === 'US'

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

  // ROUTES THAT ARE NOT PAGES AND HAVE NO LANGUAGE. Anything reaching here that
  // is not listed gets /bn stuck on the front of it, and /bn/<route> does not
  // exist, so the route answers 404 while being perfectly healthy. That has now
  // happened four times, each found by asking the live site rather than by
  // reading this file, so the exemption is one list and not one more if.
  //
  //   /hit    the visit beacon. Answered 404 to every beacon while the visit
  //           table sat empty.
  //   /step   the form-step beacon, migration 0029. Same failure, and it would
  //           have been invisible: the funnel would have shown every reporter
  //           abandoning at the first question.
  //   /data   the matcher below skips anything with a file extension, which
  //           looks like it covers the /data/*.csv exports -- but
  //           app/data/[set]/route.ts strips an OPTIONAL .csv, so the
  //           extensionless /data/districts is a supported form with no dot to
  //           skip on.
  //   /api    webhook receivers called by Resend, ZeptoMail and Cloudflare.
  //           The worst of the four: a provider reads 404 as a dead endpoint,
  //           retries a while, then disables the webhook. The loss is not one
  //           beacon but every delivery event and every reply, silently.
  //
  // These pass BEFORE the region force on purpose: a beacon or webhook fires
  // from a US reader too, and forcing /hit to /us/hit would silently kill the
  // funnel the day the US version ships.
  const LANGUAGELESS = ['/hit', '/step', '/data', '/api']
  if (LANGUAGELESS.some(p => pathname === p || pathname.startsWith(`${p}/`))) {
    return NextResponse.next()
  }

  // REGION ROUTING. The US version lives under /us (like /en sits under
  // English); the Bangladesh version keeps the clean root. Strict force:
  // a non-US reader is kept off /us entirely, and a US reader is kept off the
  // Bangladesh surface and sent to /us instead. The allowlist sees both sides.
  //
  // A US reader's /en/* and /bn/* are both sent to the /us equivalent, because
  // /en is the English face of the Bangladesh site and /bn its Bengali face;
  // neither is the US version.
  const allowlisted = isAllowlisted(req)
  if (pathname === '/us' || pathname.startsWith('/us/')) {
    if (!(allowlisted || isUS(req))) {
      const url = req.nextUrl.clone()
      url.pathname = pathname === '/us' ? '/' : pathname.slice(3)
      return NextResponse.redirect(url, 307)
    }
    // US LANGUAGE ROUTING, same shape as BD's bn/en split one level down:
    // English lives at the clean /us path, Spanish is prefixed /us/es. Every
    // page lives under app/us/[lang], so an unprefixed /us/* is rewritten to
    // /us/en/* internally (reader's address bar keeps the short form), and a
    // stray /us/en/* is redirected to the unprefixed form so a page never
    // answers at two URLs.
    if (pathname === '/us/en' || pathname.startsWith('/us/en/')) {
      const url = req.nextUrl.clone()
      url.pathname = pathname.slice('/us/en'.length) || '/us'
      return NextResponse.redirect(url, 308)
    }
    if (pathname === '/us/es' || pathname.startsWith('/us/es/')) {
      return NextResponse.next()
    }
    const url = req.nextUrl.clone()
    url.pathname = `/us/en${pathname.slice('/us'.length)}`
    return NextResponse.rewrite(url)
  }
  if (isUS(req) && !allowlisted) {
    const stripped = pathname
      .replace(/^\/(en|bn)(\/|$)/, '/')
    const url = req.nextUrl.clone()
    url.pathname = stripped === '/' ? '/us' : `/us${stripped}`
    return NextResponse.redirect(url, 307)
  }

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
