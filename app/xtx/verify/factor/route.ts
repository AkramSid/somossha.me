import { NextResponse } from 'next/server'
import type { NextRequest } from 'next/server'
import { consumeChallenge } from '@/lib/admin-auth'

export async function GET(req: NextRequest) {
  const t = req.nextUrl.searchParams.get('t') ?? ''
  const result = await consumeChallenge(t, 'factor')
  const origin = req.nextUrl.origin

  if (result === 'activated') return NextResponse.redirect(new URL('/', origin))
  if (result === 'waiting') return NextResponse.redirect(new URL('/verify/waiting?half=factor', origin))
  return NextResponse.redirect(new URL('/verify/invalid', origin))
}
