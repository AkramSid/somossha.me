'use server'

import { randomUUID, createHmac } from 'node:crypto'
import { headers } from 'next/headers'
import { revalidatePath } from 'next/cache'
import { db } from '@/lib/db-write'
import { admin } from '@/lib/db-admin'
import { attach, filesFrom } from '@/lib/evidence-store'
import { allow, tooMany } from '@/lib/ratelimit'
import { FLAG_IDS, flagById } from '@/lib/flags'
import { send } from '@/lib/mail'

const ID_RE = /^[0-9a-f]{6}$/

/** One message covering both halves. See `respond`. */
export type RespondResult = { ok: boolean; message: string }

/**
 * One response: the vote, and the receipt that goes with it.
 *
 * WHY THESE ARE ONE SUBMISSION. They were two forms side by side, and that split
 * asked the wrong question of the one reader who matters most here: the person
 * who was in the same queue AND kept the paper. They had to say "this happened
 * to me" in the left box, submit, then scroll to the right box and submit their
 * receipt separately, as if the two were unrelated acts by unrelated people. Most
 * people do the first and leave, and the ledger loses the evidence.
 *
 * THE VOTE AND THE ATTACHMENT SUCCEED OR FAIL INDEPENDENTLY, and the message
 * says which happened. A reader who already confirmed last week and has now
 * found the receipt must still be able to add it: their vote is rejected by the
 * once-per-report unique index, and that must not take the file down with it.
 * The reverse matters too, so a rejected upload never silently discards a vote.
 */
export async function respond(_prev: RespondResult | null, form: FormData): Promise<RespondResult> {
  const id = String(form.get('reportId') ?? '').trim().toLowerCase()
  const kind = String(form.get('kind') ?? '')
  if (!ID_RE.test(id)) return { ok: false, message: 'অভিযোগ নম্বর ঠিক নয়। Invalid complaint number.' }
  if (kind !== 'confirm' && kind !== 'dispute') return { ok: false, message: 'ভুল অনুরোধ। Bad request.' }
  // One limit for the pair, not one each. Two buckets would let the same person
  // spend the evidence allowance by voting.
  if (!(await allow('evidence'))) return { ok: false, message: tooMany('evidence') }
  if (!db) return { ok: false, message: 'সেবাটি এই মুহূর্তে পাওয়া যাচ্ছে না।' }

  const note = String(form.get('note') ?? '').trim()
  if (note && (note.length < 10 || note.length > 1000)) {
    return { ok: false, message: 'মন্তব্য ১০ থেকে ১০০০ অক্ষরের মধ্যে হতে হবে। Note must be 10 to 1000 characters.' }
  }

  // The state list is the one the dropped RLS policy carried, kept verbatim.
  // See the note on flagging below: 0022 moved this check out of the database.
  const { data: report } = await db.from('reports').select('id,state').eq('id', id).maybeSingle()
  if (!report || !['documented', 'corroborated', 'replied'].includes(String(report.state))) {
    return { ok: false, message: 'এই অভিযোগটি পাওয়া যায়নি। Complaint not found.' }
  }

  const pepper = process.env.SOMOSSHA_CONTACT_PEPPER ?? ''
  const h = await headers()
  const ip = (h.get('x-forwarded-for') ?? '').split(',')[0]?.trim() || h.get('x-real-ip') || 'unknown'
  const day = new Date().toISOString().slice(0, 10)
  const voter = createHmac('sha256', `${pepper}:${day}:vote`).update(ip).digest('hex').slice(0, 32)

  // The identity hash below is what makes this row count once. It is computed
  // here, from the address, and the service role is what stops a caller
  // supplying their own -- see migration 0022.
  if (!admin) return { ok: false, message: 'সেবাটি এই মুহূর্তে পাওয়া যাচ্ছে না।' }

  const { error: voteErr } = await admin.from('corroborations').insert({
    id: randomUUID().replace(/-/g, '').slice(0, 20),
    report_id: id, kind, note: note || null, voter_hash: voter,
  })
  // 23505 is the once-per-report unique index. A normal outcome, not a failure,
  // and specifically not a reason to refuse the files below.
  const already = voteErr && String(voteErr.code) === '23505'
  const voteFailed = voteErr && !already

  const files = filesFrom(form)
  let attached = 0
  let fileError: string | null = null
  if (files.length) {
    const caption = String(form.get('caption') ?? '').trim() || undefined
    const res = await attach(id, files, 'public', caption)
    attached = res.attached
    if (attached === 0) fileError = res.errors[0] ?? 'যুক্ত করা যায়নি। Could not attach.'
  }

  revalidatePath(`/r/${id}`)

  // Composed rather than picked, so a half-success never reads as a whole one.
  const parts: string[] = []
  if (voteFailed) parts.push('মত জমা দেওয়া যায়নি। Could not record your response.')
  else if (already) parts.push('আপনি ইতিমধ্যে এই অভিযোগে মত দিয়েছেন। You had already responded to this complaint.')
  else parts.push(kind === 'confirm'
    ? 'আপনার সমর্থন যুক্ত হয়েছে। Your confirmation was recorded.'
    : 'আপনার দ্বিমত যুক্ত হয়েছে। Your dispute was recorded.')

  if (attached > 0) {
    parts.push(`${attached} টি ফাইল জমা হয়েছে, যাচাইয়ের পর প্রকাশিত হবে। ${attached} file(s) submitted for review.`)
  } else if (fileError) {
    parts.push(fileError)
  }

  return { ok: !voteFailed && !fileError, message: parts.join(' ') }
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

  // ONE signing call for every path on the report, full copies and thumbnails
  // together. The shape this replaced awaited the full URL and then the
  // thumbnail inside a per-row async map: two serial round trips per piece of
  // evidence, so a report with four photographs paid eight of them before the
  // first pixel could be requested. createSignedUrls is plural for this reason.
  const bucket = admin.storage.from('evidence')
  const rows = data.map(e => e as unknown as Record<string, string | number | null>)
  const paths = [
    ...rows.map(r => String(r.path)),
    ...rows.filter(r => r.thumb_path).map(r => String(r.thumb_path)),
  ]
  const signed = await bucket.createSignedUrls(paths, 1800)
  // The order of the answer is not promised, so it is matched back by path.
  const byPath = new Map<string, string>()
  for (const r of signed.data ?? []) {
    if (r.path && r.signedUrl) byPath.set(r.path, r.signedUrl)
  }

  return rows.map(row => ({
    id: String(row.id), kind: String(row.kind),
    caption: (row.caption as string | null) ?? null,
    sha256: String(row.sha256),
    width: (row.width as number | null) ?? null,
    height: (row.height as number | null) ?? null,
    url: byPath.get(String(row.path)) ?? null,
    thumb: row.thumb_path ? byPath.get(String(row.thumb_path)) ?? null : null,
  }))
}

/**
 * Approved photographs for many reports at once, thumbnails only.
 *
 * The feed shows what a complaint looks like, not only that it has evidence,
 * and a card that says "Evidence" without showing any is a claim the reader has
 * to take on trust. One query and one batch signing call for the whole visible
 * page, because the obvious shape (evidenceFor per card) is one round trip per
 * card and the feed holds twenty of them.
 *
 * Thumbnails only, and never the full image: the card is 300px wide and the
 * full copy is up to 1920px, so serving it here would cost a reader on a phone
 * connection several megabytes to look at a list. The full image is minted when
 * the peek opens, which is also where the watermark is legible.
 *
 * `state = 'approved'` is the same gate evidenceFor uses. Pending files are not
 * public, and the feed is the most public surface there is.
 */
export async function evidenceThumbs(
  reportIds: string[],
): Promise<Record<string, { id: string; thumb: string; kind: string }[]>> {
  const out: Record<string, { id: string; thumb: string; kind: string }[]> = {}
  if (!admin) return out
  const ids = [...new Set(reportIds.filter(id => ID_RE.test(id)))].slice(0, 60)
  if (!ids.length) return out

  const { data } = await admin.from('evidence')
    .select('id,report_id,kind,thumb_path')
    .in('report_id', ids).eq('state', 'approved').eq('kind', 'image')
    .order('created_at', { ascending: true })
  if (!data?.length) return out

  // Four per card at most. A fifth tile would not be looked at from a list, and
  // every path here costs a signature.
  const wanted: { reportId: string; id: string; path: string }[] = []
  const seen: Record<string, number> = {}
  for (const e of data) {
    const row = e as unknown as Record<string, string | null>
    const rid = String(row.report_id)
    const path = row.thumb_path
    if (!path) continue
    seen[rid] = (seen[rid] ?? 0) + 1
    if (seen[rid] > 4) continue
    wanted.push({ reportId: rid, id: String(row.id), path: String(path) })
  }
  if (!wanted.length) return out

  // createSignedUrls, plural: one HTTP call for the whole page rather than one
  // per photograph. The order of the answer is not promised, so it is matched
  // back by path.
  const signed = await admin.storage.from('evidence')
    .createSignedUrls(wanted.map(w => w.path), 1800)
  const byPath = new Map<string, string>()
  for (const r of signed.data ?? []) {
    if (r.path && r.signedUrl) byPath.set(r.path, r.signedUrl)
  }

  for (const w of wanted) {
    const url = byPath.get(w.path)
    if (!url) continue
    ;(out[w.reportId] ??= []).push({ id: w.id, thumb: url, kind: 'image' })
  }
  return out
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

  // Read BEFORE the insert, so the alert below can tell "this flag is what
  // pulled it" apart from "it was already down". apply_flags (migration 0010)
  // fires synchronously on the insert itself, so by the time it returns the
  // report row already reflects the trigger's decision.
  const { data: before } = await db.from('reports').select('state,subject,office_id,district_id').eq('id', id).maybeSingle()

  // VISIBLE ONLY, and this check is load-bearing now. It used to live in the
  // RLS policy "anyone may flag a visible report"; migration 0022 dropped that
  // policy along with anon's insert grant, because the same grant let a client
  // forge flagger_hash. The service role bypasses RLS, so a condition that is
  // no longer in a policy has to be here or it is nowhere.
  if (!before || before.state === 'unverified') {
    return { ok: false, message: 'এই অভিযোগটি পাওয়া যায়নি। Complaint not found.' }
  }

  // The identity hash below is what makes this row count once. It is computed
  // here, from the address, and the service role is what stops a caller
  // supplying their own -- see migration 0022.
  if (!admin) return { ok: false, message: 'সেবাটি এই মুহূর্তে পাওয়া যাচ্ছে না।' }

  const { error } = await admin.from('flags').insert({
    id: randomUUID().replace(/-/g, '').slice(0, 20),
    report_id: id, reason, note: note || null, link: link || null, flagger_hash: flagger,
  })

  if (error) {
    if (String(error.code) === '23505') {
      return { ok: false, message: 'আপনি ইতিমধ্যে এই কারণে আপত্তি জানিয়েছেন। You have already flagged this for that reason.' }
    }
    return { ok: false, message: 'আপত্তি যোগ করা যায়নি। Could not record the flag.' }
  }

  // The circuit breaker just ran. If it took this report down, that is the one
  // outcome nobody is otherwise watching for: `hidden` has no timer and no
  // page, only `npm run flags` whenever someone thinks to run it. A pulled
  // report about a real office deserves a human within minutes, not whenever
  // that happens next, so this fires an alert instead of waiting to be found.
  // Never lets a mail failure turn a recorded flag into an error for the flagger.
  if (before && before.state !== 'hidden') {
    const { data: after } = await db.from('reports').select('state').eq('id', id).maybeSingle()
    if (after?.state === 'hidden') {
      const alertTo = process.env.SOMOSSHA_ALERT_EMAIL || 'ops@somossha.me'
      // Awaited, not fire-and-forget: a serverless function can be frozen the
      // instant it returns, and an unawaited send here would race that freeze
      // and silently never leave the process. try/catch keeps a mail outage
      // from turning an already-recorded flag into an error for the flagger.
      try {
        await send({
          identity: 'office',
          to: alertTo,
          subject: `⚠ Report pulled by flag threshold: ${id}`,
          text: [
            `A flag just crossed its threshold and the circuit breaker pulled this report from public view.`,
            ``,
            `report:   ${id}  (${before.subject ?? '(unreadable)'})`,
            `office:   ${before.office_id ?? '?'} · ${before.district_id ?? '?'}`,
            `reason:   ${reason}${note ? ` — ${note}` : ''}`,
            ``,
            `Nothing is deleted. Review it with:`,
            `  npm run flags -- --report ${id}`,
            ``,
            `If the flag is wrong, dismissing it un-hides the report immediately.`,
          ].join('\n'),
        })
      } catch {
        // best-effort; the flag itself is already recorded and the report is
        // already hidden regardless of whether this alert lands
      }
    }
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
