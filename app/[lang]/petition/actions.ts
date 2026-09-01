'use server'

import { createHmac, randomUUID } from 'node:crypto'
import { headers } from 'next/headers'
import { revalidatePath } from 'next/cache'
import { z } from 'zod'
import { db } from '@/lib/db-write'
import { admin } from '@/lib/db-admin'
import { allow, tooMany } from '@/lib/ratelimit'
import { DISTRICT_IDS, DIVISION_IDS } from '@/lib/registry/geography'
import { OFFICE_IDS, nextAuthority } from '@/lib/registry/offices'

/**
 * Petitions: many people, one grievance, addressed one rung up the ladder.
 *
 * The addressee is never taken from the form. It is derived server-side from the
 * office at fault via the escalation table, because a petition aimed at an
 * authority with no jurisdiction is worse than none: it burns the single attempt
 * most people are willing to make.
 */

const newSchema = z.object({
  reportId: z.string().regex(/^[0-9a-f]{6}$/).optional(),
  officeId: z.enum(OFFICE_IDS),
  division: z.enum(DIVISION_IDS),
  district: z.enum(DISTRICT_IDS),
  upazila:  z.string().trim().max(60).optional(),
  title:    z.string().trim().min(8).max(160),
  body:     z.string().trim().min(40).max(6000),
  threshold: z.number().int().min(5).max(10000).default(25),
})

/**
 * A number as a Bangla keyboard produces it.
 *
 * Every numeric field on this site can arrive in Bengali numerals, and
 * `Number('২৫')` is NaN. This used to sit further down the file and serve only
 * the signature figures, while the petition threshold went through a bare
 * `Number(...) || 25`: someone typing their own number in Bangla digits got a
 * silent fallback to twenty-five, with no error and no way to tell it had
 * happened. One parser, used by both.
 */
const num = (v: FormDataEntryValue | null): number | null => {
  const s = String(v ?? '').replace(/[০-৯]/g, d => String(d.charCodeAt(0) - 0x09e6)).replace(/[,\s]/g, '').trim()
  if (!s) return null
  const n = Number(s)
  return Number.isFinite(n) && n >= 0 ? Math.floor(n) : null
}

export type NewResult = { ok: true; id: string } | { ok: false; message: string }

export async function startPetition(_prev: NewResult | null, form: FormData): Promise<NewResult> {
  if (!(await allow('suggestion'))) return { ok: false, message: tooMany('suggestion') }

  const raw = {
    reportId: String(form.get('reportId') ?? '').trim() || undefined,
    officeId: form.get('officeId'),
    division: form.get('division'),
    district: form.get('district'),
    upazila:  String(form.get('upazila') ?? '').trim() || undefined,
    title:    String(form.get('title') ?? ''),
    body:     String(form.get('body') ?? ''),
    threshold: num(form.get('threshold')) ?? 25,
  }
  const parsed = newSchema.safeParse(raw)
  if (!parsed.success) {
    // The threshold is called out by name because it is the one field a reader
    // can now type freely, and "fill in every box correctly" is no help to
    // somebody who put 3 or 50000 in it.
    const bad = newSchema.safeParse({ ...raw, threshold: 25 }).success
    return {
      ok: false,
      message: bad
        ? 'সই সংখ্যা ৫ থেকে ১০,০০০ এর মধ্যে হতে হবে।'
        : 'সব ঘর ঠিকভাবে পূরণ করুন। শিরোনাম অন্তত ৮ ও বিবরণ অন্তত ৪০ অক্ষরের হতে হবে।',
    }
  }
  if (!db) return { ok: false, message: 'সেবাটি এই মুহূর্তে পাওয়া যাচ্ছে না।' }

  const p = parsed.data
  // Derived, never submitted. See the note above.
  const to = nextAuthority(p.officeId)
  if (!to) {
    return { ok: false, message: 'এই দপ্তরের উপরে আর কোনো ধাপ নেই। দুদক বা তথ্য কমিশনে সরাসরি অভিযোগ করতে হবে।' }
  }

  const id = randomUUID().replace(/-/g, '').slice(0, 10)
  const { error } = await db.from('petitions').insert({
    id,
    report_id: p.reportId ?? null,
    office_id: p.officeId,
    addressed_to: to.id,
    division_id: p.division, district_id: p.district, upazila: p.upazila ?? null,
    title: p.title, body: p.body, threshold: p.threshold,
    // state and rung are omitted: RLS requires them at their defaults, so a
    // petition cannot be created pre-submitted or already part-way up the ladder.
  })
  if (error) return { ok: false, message: 'শুরু করা যায়নি। আবার চেষ্টা করুন।' }

  revalidatePath('/petition')
  return { ok: true, id }
}

export type SignResult = { ok: boolean; message: string }

export async function signPetition(_prev: SignResult | null, form: FormData): Promise<SignResult> {
  const id = String(form.get('petitionId') ?? '').trim()
  // A malformed id is a broken or truncated link, not a missing petition, and
  // saying "not found" for it sends the reader looking for a petition that was
  // never addressed. Three outcomes, three sentences: see the state check below.
  if (!/^[0-9a-f]{10}$/.test(id)) {
    return { ok: false, message: 'লিংকটি ঠিক নয়। আবেদনের ঠিকানাটি আবার দেখুন। That link is not valid, please check the petition address.' }
  }
  if (!(await allow('evidence'))) return { ok: false, message: tooMany('evidence') }
  if (!db) return { ok: false, message: 'সেবাটি এই মুহূর্তে পাওয়া যাচ্ছে না।' }

  const note = String(form.get('note') ?? '').trim()
  if (note && (note.length < 10 || note.length > 600)) {
    return { ok: false, message: 'মন্তব্য ১০ থেকে ৬০০ অক্ষরের মধ্যে হতে হবে।' }
  }

  const pepper = process.env.SOMOSSHA_CONTACT_PEPPER ?? ''
  const h = await headers()
  const ip = (h.get('x-forwarded-for') ?? '').split(',')[0]?.trim() || h.get('x-real-ip') || 'unknown'
  const day = new Date().toISOString().slice(0, 10)
  const signer = createHmac('sha256', `${pepper}:${day}:sign`).update(ip).digest('hex').slice(0, 32)

  // The identity hash below is what makes this row count once. It is computed
  // here, from the address, and the service role is what stops a caller
  // supplying their own -- see migration 0022.
  if (!admin) return { ok: false, message: 'সেবাটি এই মুহূর্তে পাওয়া যাচ্ছে না।' }

  // Was the RLS policy "anyone may sign", dropped in 0022 with anon's insert
  // grant. The service role bypasses RLS, so this has to be checked here.
  //
  // A petition that exists but has moved on is told apart from one that does
  // not exist. Both used to answer "not found", which is wrong in the case that
  // actually happens: a signing link shared around keeps circulating after the
  // petition is submitted, and the people arriving late deserve to know it went
  // rather than be told it was never there. Nothing is leaked by saying so --
  // every petition on this site is public, and its state is on its own page.
  const { data: petition } = await db.from('petitions').select('id,state').eq('id', id).maybeSingle()
  if (!petition) return { ok: false, message: 'আবেদনটি পাওয়া যায়নি। No petition with that number.' }
  if (!['open', 'ready'].includes(String(petition.state))) {
    return {
      ok: false,
      message: 'এই আবেদনে আর সই নেওয়া হচ্ছে না, এটি ইতিমধ্যে দপ্তরে জমা পড়েছে। This petition is closed for signing; it has already gone to the office.',
    }
  }

  const { error } = await admin.from('petition_signatures').insert({
    id: randomUUID().replace(/-/g, '').slice(0, 20),
    petition_id: id, signer_hash: signer,
    note: note || null,
    taka_lost: num(form.get('takaLost')),
    days_lost: num(form.get('daysLost')),
  })
  if (error) {
    if (String(error.code) === '23505') {
      return { ok: false, message: 'আপনি ইতিমধ্যে এই আবেদনে সই করেছেন। You have already signed this petition.' }
    }
    return { ok: false, message: 'সই করা যায়নি। Could not sign.' }
  }

  revalidatePath(`/petition/${id}`)
  return { ok: true, message: 'ধন্যবাদ। আপনার সই যুক্ত হয়েছে। Thank you, your signature was recorded.' }
}
