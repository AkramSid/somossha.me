import { NextResponse } from 'next/server'
import type { NextRequest } from 'next/server'
import { destroySession } from '@/lib/admin-auth'

export async function POST(req: NextRequest) {
  await destroySession()
  return NextResponse.redirect(new URL('/login', req.nextUrl.origin))
}
