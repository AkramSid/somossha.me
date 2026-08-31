'use server'

import { redirect } from 'next/navigation'
import { startChallenge } from '@/lib/admin-auth'
import { allow, tooMany } from '@/lib/ratelimit'

export async function requestLogin(): Promise<void> {
  if (!(await allow('adminLogin'))) {
    redirect(`/login?err=${encodeURIComponent(tooMany('adminLogin'))}`)
  }
  const { ok, reason } = await startChallenge()
  if (!ok) {
    // One cause per message. A message that lists three possibilities is a
    // message that sends whoever reads it to check all three.
    const why =
      reason === 'no-db'
        ? 'No database connection on the server. SUPABASE_SERVICE_ROLE_KEY is missing from this deployment.'
        : reason === 'db-write'
          ? 'The database refused to record the sign-in. Nothing was emailed.'
          : 'The links were not accepted by any mail provider. Resend caps at about 200 a day and resets at 00:00 UTC; ZeptoMail only runs if ZEPTOMAIL_TOKEN is set on this deployment.'
    redirect(`/login?err=${encodeURIComponent(why)}`)
  }
  redirect('/login?sent=1')
}
