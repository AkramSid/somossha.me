'use server'

import { createHash } from 'node:crypto'
import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'
import { admin } from '@/lib/db-admin'
import { allow, tooMany } from '@/lib/ratelimit'

/**
 * The office's side of the right of reply.
 *
 * There is no account and no login here, and that is the design rather than a
 * shortcut. An office is not a user: the person who answers is whichever officer
 * the letter reached, they answer once, and asking a UNO to create a password on
 * a citizens' ledger is asking them not to answer at all. What authenticates the
 * reply is possession of a 256-bit token that was mailed to the office's own
 * published address, which is the same standard a password reset runs on.
 *
 * The token is never stored. Only its SHA-256 lives in `reply_tokens`, a table
 * with no grant to anon and no RLS policy at all, so PostgREST cannot see it and
 * a future migration has no policy to widen by accident.
 */

/** SHA-256, hex. The token is high-entropy and random, so no stretching: this
 *  is a lookup key for an unguessable string, not a password hash. */
const hashToken = (raw: string): string => createHash('sha256').update(raw).digest('hex')

/** 32 random bytes, base64url. Anything else is a forgery or a truncated link. */
const TOKEN_RE = /^[A-Za-z0-9_-]{43}$/

export type ReplyTarget = {
  reportId: string
  subject: string
  officeId: string
  districtId: string
  occurredOn: string
  deadline: string | null
}

export type ReplyState =
  | { kind: 'open'; target: ReplyTarget }
  /** The token is real and has been spent. The holder already answered. */
  | { kind: 'used'; reportId: string }
  | { kind: 'invalid' }

/**
 * What this token can do, in three states rather than two.
 *
 * `used` is separated out because "this link is not working" is a lie to the one
 * person most likely to see it: an officer who answered, then clicked the link in
 * the mail again, or hit back. Telling them their link is broken invites a second
 * attempt and an email to ops@ about a reply that landed perfectly.
 *
 * It leaks nothing. Distinguishing `used` from `invalid` only tells the holder of
 * a real token something they already know, and a token is 256 bits, so nobody
 * reaches this state by guessing. `invalid` still covers "no such token", "the
 * report was withdrawn" and "the report was hidden" with one message, because
 * those distinctions are useful only to somebody probing.
 */
export async function replyState(raw: string): Promise<ReplyState> {
  if (!TOKEN_RE.test(raw) || !admin) return { kind: 'invalid' }

  const { data: tok } = await admin
    .from('reply_tokens')
    .select('token_hash,report_id,used_at')
    .eq('token_hash', hashToken(raw))
    .maybeSingle()
  if (!tok) return { kind: 'invalid' }
  if (tok.used_at) return { kind: 'used', reportId: String(tok.report_id) }

  const target = await resolveToken(raw)
  return target ? { kind: 'open', target } : { kind: 'invalid' }
}

/**
 * Resolve a token to the report it may answer, or null.
 *
 * Null for every failure and never a reason. `replyState` above is what the page
 * calls; this stays null-or-target because the ACTION needs exactly that, and a
 * write path should not be reasoning about display states.
 */
export async function resolveToken(raw: string): Promise<ReplyTarget | null> {
  if (!TOKEN_RE.test(raw)) return null
  if (!admin) return null

  const { data: tok } = await admin
    .from('reply_tokens')
    .select('token_hash,report_id,used_at')
    .eq('token_hash', hashToken(raw))
    .maybeSingle()
  if (!tok || tok.used_at) return null

  const { data: r } = await admin
    .from('reports')
    .select('id,subject,office_id,district_id,occurred_on,reply_deadline,replied_at,state')
    .eq('id', tok.report_id)
    .maybeSingle()
  // A report that was hidden by the flag circuit breaker is not answerable: the
  // reply would publish onto a page the public cannot see, and the office would
  // reasonably think it had been recorded.
  if (!r || r.replied_at || r.state === 'hidden' || r.state === 'unverified') return null

  return {
    reportId: String(r.id),
    subject: String(r.subject),
    officeId: String(r.office_id),
    districtId: String(r.district_id),
    occurredOn: String(r.occurred_on),
    deadline: (r.reply_deadline as string | null) ?? null,
  }
}

export type ReplyResult = { ok: boolean; message: string }

export async function submitReply(_prev: ReplyResult | null, form: FormData): Promise<ReplyResult> {
  const raw = String(form.get('token') ?? '')
  const body = String(form.get('body') ?? '').trim()
  const designation = String(form.get('designation') ?? '').trim()
  // Only decides which language the redirect lands in, so an unrecognised value
  // is Bengali rather than an error.
  const lang = String(form.get('lang') ?? 'bn') === 'en' ? 'en' : 'bn'

  if (!(await allow('reply'))) return { ok: false, message: tooMany('reply') }
  if (!admin) return { ok: false, message: 'সেবাটি এই মুহূর্তে পাওয়া যাচ্ছে না। Service unavailable.' }

  // Re-resolved rather than trusted from the form. The page that rendered this
  // form checked the token, but the form is a POST body and anyone can send one.
  const target = await resolveToken(raw)
  if (!target) {
    return { ok: false, message: 'এই লিংকটি আর কাজ করছে না। This link is no longer valid.' }
  }
  // Mirrors the CHECK constraint in migration 0019, so a rejection is a sentence
  // in the browser rather than a Postgres error in a log.
  if (body.length < 20 || body.length > 6000) {
    return { ok: false, message: 'জবাব ২০ থেকে ৬০০০ অক্ষরের মধ্যে হতে হবে। The reply must be between 20 and 6000 characters.' }
  }
  if (designation.length < 2 || designation.length > 120) {
    return { ok: false, message: 'পদের নাম লিখুন। Please give the designation replying.' }
  }

  const now = new Date().toISOString()

  // Burn the token FIRST, and conditionally. `.is('used_at', null)` makes this a
  // compare-and-set: two submissions racing each other, or one office clicking
  // twice, means the second update matches no row and stops here. Publishing
  // first and burning after would let a double click publish two replies.
  const { data: burned } = await admin
    .from('reply_tokens')
    .update({ used_at: now })
    .eq('token_hash', hashToken(raw))
    .is('used_at', null)
    .select('token_hash')
  if (!burned || burned.length === 0) {
    return { ok: false, message: 'এই লিংকটি আর কাজ করছে না। This link is no longer valid.' }
  }

  const { data: saved, error } = await admin
    .from('reports')
    .update({
      reply_body: body,
      reply_designation: designation,
      replied_at: now,
      state: 'replied',
    })
    .eq('id', target.reportId)
    // `hidden` is not in this list on purpose. A report the flag circuit breaker
    // pulled between the token check above and this write must stay pulled, and
    // must not be quietly republished by an office answering it.
    .in('state', ['documented', 'corroborated'])
    .select('id')

  // No error and no row is the case worth naming: the state moved under us. The
  // token is already burned either way, so an invitation to retry would be a lie.
  if (error || !saved || saved.length === 0) {
    return { ok: false, message: 'জবাবটি সংরক্ষণ করা যায়নি। ops@somossha.me ঠিকানায় জানান। Could not save the reply, please write to ops@somossha.me.' }
  }

  revalidatePath(`/r/${target.reportId}`)
  revalidatePath(`/en/r/${target.reportId}`)

  // LEAVE THIS PAGE. Not decoration, and not a preference.
  //
  // `revalidatePath` refreshes the route the action was called from as well, so
  // this page re-rendered, called its own loader again, found the token it had
  // just burned, and replaced the success card with "This link is not working".
  // The reply was safely published and the officer who sent it was told their
  // link was broken. Found by submitting one on production.
  //
  // Redirecting sidesteps the stale render entirely and lands them somewhere
  // better than a success card: the complaint itself, with their answer on it.
  // That IS the confirmation. `?replied=1` is only for the banner.
  redirect(`${lang === 'en' ? '/en' : ''}/r/${target.reportId}?replied=1`)
}
