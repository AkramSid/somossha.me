'use server'

import { randomUUID, createHmac } from 'node:crypto'
import { headers } from 'next/headers'
import { revalidatePath } from 'next/cache'
import { db } from '@/lib/db'
import { admin } from '@/lib/db-admin'
import { attach, filesFrom } from '@/lib/evidence-store'
import { allow, tooMany } from '@/lib/ratelimit'
import { FLAG_IDS, flagById } from '@/lib/flags'

const ID_RE = /^[0-9a-f]{6}$/

export type EvidenceResult = { ok: boolean; message: string }

/**
 * Anyone may add evidence to a PUBLISHED report. This is the corroboration
 * story: the person who was in the same queue often has the receipt the original
 * reporter lost. Additions land in state 'pending' like everything else.
 */
export async function addEvidence(_prev: EvidenceResult | null, form: FormData): Promise<EvidenceResult> {
  const id = String(form.get('reportId') ?? '').trim().toLowerCase()
  if (!ID_RE.test(id)) return { ok: false, message: 'অভিযোগ নম্বর ঠিক নয়। Invalid complaint number.' }
  if (!(await allow('evidence'))) return { ok: false, message: tooMany('evidence') }

  // Never trust the id from the form alone: confirm the report is published
  // before touching storage, or this becomes an upload endpoint for any string.
  if (!db) return { ok: false, message: 'সেবাটি এই মুহূর্তে পাওয়া যাচ্ছে না।' }
  const { data: report } = await db.from('reports').select('id').eq('id', id).maybeSingle()
  if (!report) return { ok: false, message: 'এই অভিযোগটি পাওয়া যায়নি। Complaint not found.' }

  const files = filesFrom(form)
  if (!files.length) return { ok: false, message: 'কোনো ফাইল বেছে নেওয়া হয়নি। No file selected.' }

  const caption = String(form.get('caption') ?? '').trim() || undefined
  const res = await attach(id, files, 'public', caption)
  if (res.attached === 0) {
    return { ok: false, message: res.errors[0] ?? 'যুক্ত করা যায়নি। Could not attach.' }
  }
  revalidatePath(`/r/${id}`)
  return {
    ok: true,
    message: `${res.attached} টি ফাইল জমা হয়েছে, যাচাইয়ের পর প্রকাশিত হবে। ${res.attached} file(s) submitted for review.`,
  }
}

export type VoteResult = { ok: boolean; message: string }

/**
 * Confirm or dispute a report.
 *
 * The voter key is the same construction the rate limiter uses: an HMAC of the
 * client address under a pepper that rotates daily. It stops one person voting
 * fifty times without recording who they are, and it stops being linkable
 * tomorrow. A unique index on (report_id, voter_hash) does the enforcement.
 */
export async function corroborate(_prev: VoteResult | null, form: FormData): Promise<VoteResult> {
  const id = String(form.get('reportId') ?? '').trim().toLowerCase()
  const kind = String(form.get('kind') ?? '')
  if (!ID_RE.test(id)) return { ok: false, message: 'অভিযোগ নম্বর ঠিক নয়।' }
  if (kind !== 'confirm' && kind !== 'dispute') return { ok: false, message: 'ভুল অনুরোধ।' }
  if (!(await allow('evidence'))) return { ok: false, message: tooMany('evidence') }
  if (!db) return { ok: false, message: 'সেবাটি এই মুহূর্তে পাওয়া যাচ্ছে না।' }

  const note = String(form.get('note') ?? '').trim()
  if (note && (note.length < 10 || note.length > 1000)) {
    return { ok: false, message: 'মন্তব্য ১০ থেকে ১০০০ অক্ষরের মধ্যে হতে হবে। Note must be 10 to 1000 characters.' }
  }

  const pepper = process.env.SOMOSSHA_CONTACT_PEPPER ?? ''
  const h = await headers()
  const ip = (h.get('x-forwarded-for') ?? '').split(',')[0]?.trim() || h.get('x-real-ip') || 'unknown'
  const day = new Date().toISOString().slice(0, 10)
  const voter = createHmac('sha256', `${pepper}:${day}:vote`).update(ip).digest('hex').slice(0, 32)

  const { error } = await db.from('corroborations').insert({
    id: randomUUID().replace(/-/g, '').slice(0, 20),
    report_id: id, kind, note: note || null, voter_hash: voter,
  })

  if (error) {
    // 23505 is the once-per-report unique index, which is a normal outcome
    // rather than a failure worth alarming the reader about.
    if (String(error.code) === '23505') {
      return { ok: false, message: 'আপনি ইতিমধ্যে এই অভিযোগে মত দিয়েছেন। You have already responded to this complaint.' }
    }
    return { ok: false, message: 'জমা দেওয়া যায়নি। Could not record your response.' }
  }

  revalidatePath(`/r/${id}`)
  return {
    ok: true,
    message: kind === 'confirm'
      ? 'ধন্যবাদ। আপনার সমর্থন যুক্ত হয়েছে। Thank you, your confirmation was recorded.'
      : 'ধন্যবাদ। আপনার দ্বিমত যুক্ত হয়েছে। Thank you, your dispute was recorded.',
  }
}

/**
 * Evidence for display. Signed URLs are minted per request and never stored.
 *
 * TTL is 30 minutes rather than the 5 used elsewhere, and that is dictated by
 * caching: this page is ISR with a stale window, so a reader can be served HTML
 * that was rendered minutes ago. A 5 minute signature would already be dead by
 * the time it reached them. 30 minutes clears the stale window with room to
 * spare while still making a copied link worthless within the hour.
 */
export async function evidenceFor(reportId: string): Promise<{
  id: string; kind: string; caption: string | null; sha256: string
  width: number | null; height: number | null; url: string | null; thumb: string | null
}[]> {
  if (!admin) return []
  const { data } = await admin.from('evidence')
    .select('id,kind,caption,sha256,width,height,path,thumb_path')
    .eq('report_id', reportId).eq('state', 'approved')
    .order('created_at', { ascending: true })
  if (!data) return []

  const bucket = admin.storage.from('evidence')
  return Promise.all(data.map(async (e) => {
    const row = e as unknown as Record<string, string | number | null>
    const full = await bucket.createSignedUrl(String(row.path), 1800)
    const th = row.thumb_path ? await bucket.createSignedUrl(String(row.thumb_path), 1800) : null
    return {
      id: String(row.id), kind: String(row.kind),
      caption: (row.caption as string | null) ?? null,
      sha256: String(row.sha256),
      width: (row.width as number | null) ?? null,
      height: (row.height as number | null) ?? null,
      url: full.data?.signedUrl ?? null,
      thumb: th?.data?.signedUrl ?? null,
    }
  }))
}

export type FlagResult = { ok: boolean; message: string }

/**
 * Flag a report. One click to pick a reason, plus evidence where a bare reason
 * is not enough on its own.
 *
 * The database is the enforcer: a trigger recounts distinct flaggers per reason
 * and pulls the report the moment any reason crosses its own threshold. Nothing
 * here decides that, which matters because this endpoint is public.
 */
export async function flagReport(_prev: FlagResult | null, form: FormData): Promise<FlagResult> {
  const id = String(form.get('reportId') ?? '').trim().toLowerCase()
  const reason = String(form.get('reason') ?? '')
  if (!ID_RE.test(id)) return { ok: false, message: 'অভিযোগ নম্বর ঠিক নয়। Invalid complaint number.' }
  if (!FLAG_IDS.includes(reason)) return { ok: false, message: 'ভুল অনুরোধ। Invalid request.' }
  if (!(await allow('evidence'))) return { ok: false, message: tooMany('evidence') }
  if (!db) return { ok: false, message: 'সেবাটি এই মুহূর্তে পাওয়া যাচ্ছে না।' }

  const note = String(form.get('note') ?? '').trim()
  const spec = flagById(reason)
  if (spec?.needsNote && note.length < 10) {
    return {
      ok: false,
      message: 'এই কারণটির জন্য সংক্ষিপ্ত ব্যাখ্যা দিতে হবে (অন্তত ১০ অক্ষর)। This reason needs a short explanation.',
    }
  }
  if (note && note.length > 1000) return { ok: false, message: 'ব্যাখ্যা ১০০০ অক্ষরের বেশি নয়।' }

  const link = String(form.get('link') ?? '').trim()
  // Stored and shown to whoever reviews the flag, so anything but http(s) is refused.
  if (link && !/^https?:\/\//.test(link)) {
    return { ok: false, message: 'লিংকটি http বা https দিয়ে শুরু হতে হবে।' }
  }

  const pepper = process.env.SOMOSSHA_CONTACT_PEPPER ?? ''
  const h = await headers()
  const ip = (h.get('x-forwarded-for') ?? '').split(',')[0]?.trim() || h.get('x-real-ip') || 'unknown'
  const day = new Date().toISOString().slice(0, 10)
  const flagger = createHmac('sha256', `${pepper}:${day}:flag`).update(ip).digest('hex').slice(0, 32)

  const { error } = await db.from('flags').insert({
    id: randomUUID().replace(/-/g, '').slice(0, 20),
    report_id: id, reason, note: note || null, link: link || null, flagger_hash: flagger,
  })

  if (error) {
    if (String(error.code) === '23505') {
      return { ok: false, message: 'আপনি ইতিমধ্যে এই কারণে আপত্তি জানিয়েছেন। You have already flagged this for that reason.' }
    }
    return { ok: false, message: 'আপত্তি যোগ করা যায়নি। Could not record the flag.' }
  }

  revalidatePath(`/r/${id}`)
  return {
    ok: true,
    message: 'ধন্যবাদ। আপত্তিটি প্রকাশ্যে যুক্ত হয়েছে। Thank you, your flag is recorded and public.',
  }
}

export type FlagCount = { reason: string; flaggers: number; threshold: number }

/** Public flag tally for a report. */
export async function flagsFor(reportId: string): Promise<FlagCount[]> {
  if (!db) return []
  const { data } = await db.from('flag_counts')
    .select('reason,flaggers,threshold').eq('report_id', reportId)
  return ((data ?? []) as unknown as Record<string, unknown>[]).map(r => ({
    reason: String(r.reason),
    flaggers: Number(r.flaggers) || 0,
    threshold: Number(r.threshold) || 0,
  }))
}
