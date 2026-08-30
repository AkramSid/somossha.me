'use server'

import { redirect } from 'next/navigation'
import { startChallenge } from '@/lib/admin-auth'
import { allow, tooMany } from '@/lib/ratelimit'

export async function requestLogin(): Promise<void> {
  if (!(await allow('adminLogin'))) {
    redirect(`/login?err=${encodeURIComponent(tooMany('adminLogin'))}`)
  }
  await startChallenge()
  redirect('/login?sent=1')
}
