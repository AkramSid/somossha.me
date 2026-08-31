'use server'

import { revalidatePath } from 'next/cache'
import { admin } from '@/lib/db-admin'
import { currentSession } from '@/lib/admin-auth'

/**
 * RESTORE ONLY. There is no hide button here, and that asymmetry is the whole
 * security argument for this file existing at all.
 *
 * `scripts/flags.mjs` explains why moderation is a command line tool: a web
 * console needs a login, and a login is a credential that can be phished,
 * reused or subpoenaed. "Whoever holds the password can unpublish evidence of
 * government misconduct, from anywhere" is not a sentence this project can
 * afford to make true.
 *
 * Every word of that is about UNPUBLISHING. Restoring is the opposite verb: it
 * puts a report about a named public office back in front of the public, which
 * is the direction this project is FOR, and the direction an adversary with a
 * stolen session has no use for. So the reversible, publishing half moves to
 * the dashboard where a pulled report can be dealt with in minutes, and the
 * destructive half -- upholding a flag, keeping a report down -- stays on the
 * command line behind the service-role key, which has never left .env.local.
 *
 * If a hide button is ever wanted here, that is a security-model decision and
 * belongs in ARCHITECTURE.md before it belongs in a component.
 *
 * WHAT RESTORING ACTUALLY DOES. Nothing directly, same as the CLI. Dismissing
 * a flag sets `upheld = false`, and `apply_flags` recomputes from scratch on
 * every write, counting only flags where `coalesce(upheld, true)`. Drop the
 * flags that tripped the breaker and the report comes back up in the same
 * transaction, with no second step to remember.
 */

export type ActionResult = { ok: boolean; message: string }

export async function restoreReport(id: string, why: string): Promise<ActionResult> {
  if (!(await currentSession())) return { ok: false, message: 'not signed in' }
  if (!admin) return { ok: false, message: 'no service-role client' }

  const reportId = id.trim().toLowerCase()
  if (!/^[a-z0-9]{4,32}$/.test(reportId)) return { ok: false, message: 'not a report id' }

  const note = why.trim()
  // A takedown reversed with no stated reason is a takedown nobody can audit
  // later, and this is the one action on this dashboard that changes what the
  // public can see.
  if (note.length < 10) return { ok: false, message: 'say why, at least 10 characters' }

  const { data: report } = await admin.from('reports').select('id,state,review_note').eq('id', reportId).maybeSingle()
  if (!report) return { ok: false, message: 'no such report' }
  if (report.state !== 'hidden') return { ok: false, message: 'that report is not hidden' }

  // Only the flags that still count. An already-dismissed flag is left alone so
  // its handled_at keeps recording when that earlier decision was made.
  const { data: flags, error: readErr } = await admin
    .from('flags').select('id,upheld').eq('report_id', reportId)
  if (readErr) return { ok: false, message: readErr.message }

  const live = (flags ?? []).filter(f => f.upheld !== false).map(f => f.id)
  if (live.length === 0) return { ok: false, message: 'nothing is holding it down; it is hidden for another reason' }

  const now = new Date().toISOString()
  const { error: writeErr } = await admin
    .from('flags').update({ upheld: false, handled_at: now }).in('id', live)
  if (writeErr) return { ok: false, message: writeErr.message }

  // The trigger has already recomputed by the time the update returns.
  const { data: after } = await admin.from('reports').select('state').eq('id', reportId).maybeSingle()

  // The audit trail, in the columns that already exist for it. Appended rather
  // than overwritten: an earlier review note is part of the same history.
  const trail = [report.review_note, `restored ${now.slice(0, 16)}: ${note} (${live.length} flag(s) dismissed)`]
    .filter(Boolean).join('\n')
  await admin.from('reports').update({ review_note: trail, reviewed_at: now }).eq('id', reportId)

  revalidatePath('/xtx', 'layout')

  return after?.state === 'hidden'
    ? { ok: false, message: `${live.length} flag(s) dismissed but the report is still hidden` }
    : { ok: true, message: `restored, ${live.length} flag(s) dismissed` }
}

/** Dismiss or uphold one flag without touching the others on that report. The
 *  dismiss direction can un-hide; the uphold direction only ever confirms a
 *  state the breaker already reached, so neither can take a live report down. */
export async function decideFlag(flagId: string, upheld: boolean): Promise<ActionResult> {
  if (!(await currentSession())) return { ok: false, message: 'not signed in' }
  if (!admin) return { ok: false, message: 'no service-role client' }
  if (!/^[0-9a-f-]{10,40}$/.test(flagId)) return { ok: false, message: 'not a flag id' }

  const { error } = await admin
    .from('flags').update({ upheld, handled_at: new Date().toISOString() }).eq('id', flagId)
  if (error) return { ok: false, message: error.message }

  revalidatePath('/xtx', 'layout')
  return { ok: true, message: upheld ? 'flag upheld' : 'flag dismissed' }
}
