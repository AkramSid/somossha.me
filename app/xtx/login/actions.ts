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
    redirect(`/login?err=${encodeURIComponent('Could not start sign-in. The database may not be reachable, or migration 0021 has not been applied.')}`)
  }
  redirect('/login?sent=1')
}
