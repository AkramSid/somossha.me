'use server'

import { admin } from '@/lib/db-admin'
import { allow, tooMany } from '@/lib/ratelimit'
import { hashMatches } from '@/lib/model/contact'
import { STATES } from '@/lib/model/report'

export type TrackResult =
  | { ok: false; message: string }
  | {
      ok: true
      id: string
      state: string
      stateBn: string
      stateEn: string
      published: boolean
      subject: string | null
      submittedOn: string
      claimed: boolean | null   // null when no email was supplied
    }

const ID_RE = /^[0-9a-f]{6}$/

export async function trackReport(_prev: TrackResult | null, form: FormData): Promise<TrackResult> {
  const id = String(form.get('id') ?? '').trim().toLowerCase()
  const email = String(form.get('email') ?? '').trim()

  // This endpoint can confirm whether a given email filed a given report, which
  // makes it the most sensitive surface on the site. Limited before any lookup.
  if (!(await allow('track'))) return { ok: false, message: tooMany('track') }

  if (!ID_RE.test(id)) {
    return { ok: false, message: 'আইডিটি ৬ অক্ষরের হতে হবে, যেমন a1b2c3।' }
  }
  if (!admin) {
    return { ok: false, message: 'সেবাটি এই মুহূর্তে পাওয়া যাচ্ছে না।' }
  }

  const { data, error } = await admin
    .from('reports')
    .select('id,state,subject,created_at,contact_hash')
    .eq('id', id)
    .maybeSingle()

  // A missing id and an existing-but-unreadable id return the same message on
  // purpose. Distinguishing them would turn this box into an oracle for probing
  // which ids exist.
  if (error || !data) {
    return { ok: false, message: 'এই আইডিতে কোনো রিপোর্ট পাওয়া যায়নি।' }
  }

  const state = String(data.state)
  const published = state !== 'unverified'
  const st = Object.values(STATES).find(s => s.id === state)
  const stateBn = st?.bn ?? state
  const stateEn = st?.en ?? state

  return {
    ok: true,
    id: String(data.id),
    state,
    stateBn,
    stateEn,
    published,
    // The subject is withheld until the report is published, an unreviewed
    // report's contents are not public, and this endpoint is public.
    subject: published ? (data.subject as string) : null,
    submittedOn: String(data.created_at).slice(0, 10),
    claimed: email ? hashMatches(email, data.contact_hash as string | null) : null,
  }
}
