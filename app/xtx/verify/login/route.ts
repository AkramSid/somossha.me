import { NextResponse } from 'next/server'
import type { NextRequest } from 'next/server'
import { consumeChallenge } from '@/lib/admin-auth'

/** Always redirects by origin + a clean public path, never by the rewritten
 *  internal one -- proxy.ts maps this file to /verify/login on the admin
 *  host, and req.nextUrl.pathname would read /xtx/verify/login here. */
export async function GET(req: NextRequest) {
  const t = req.nextUrl.searchParams.get('t') ?? ''
  const result = await consumeChallenge(t, 'login')
  const origin = req.nextUrl.origin

  if (result === 'activated') return NextResponse.redirect(new URL('/', origin))
  if (result === 'waiting') return NextResponse.redirect(new URL('/verify/waiting?half=login', origin))
  return NextResponse.redirect(new URL('/verify/invalid', origin))
}
