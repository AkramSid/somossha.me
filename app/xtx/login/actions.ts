'use server'

import { redirect } from 'next/navigation'
import { startChallenge } from '@/lib/admin-auth'
import { allow, tooMany } from '@/lib/ratelimit'

export async function requestLogin(): Promise<void> {
  if (!(await allow('adminLogin'))) {
    redirect(`/login?err=${encodeURIComponent(tooMany('adminLogin'))}`)
  }
  const { ok } = await startChallenge()
  if (!ok) {
    redirect(`/login?err=${encodeURIComponent('Could not send both links. Either the database is unreachable, or the mail providers are out of daily quota — try again once that resets.')}`)
  }
  redirect('/login?sent=1')
}
