import { admin } from '@/lib/db-admin'

/**
 * What came back.
 *
 * Every other model in this folder reports what the project did. This one
 * reports what was done to it, which until migration 0023 nothing could: replies
 * from offices and agencies landed in a Gmail inbox and the system never saw
 * them. Right-of-reply is printed on every report page as a promise, and a
 * promise whose answers are invisible to everyone but one mailbox owner is not
 * an accountable one.
 *
 * A QUEUE, NOT AN ARCHIVE. The ordering that matters is unanswered first, and
 * `handled_at` is the only thing about a row that ever changes. Nothing here
 * replies, and nothing should: a recruiting agency or a UNO's office writing to
 * a civic ledger deserves a person, and an autoresponder on this address would
 * be the fastest way to make the project look automated at exactly the moment
 * it needs to look accountable.
 */

export type InboundRow = {
  id: string
  from: string
  fromName: string | null
  to: string
  subject: string | null
  body: string | null
  receivedAt: string
  handledAt: string | null
  /** true forwarded, false the forward failed, null not reported. Never "no". */
  forwarded: boolean | null
  forwardError: string | null
  /** reply | report | bounce | auto. Only `reply` is forwarded to the mailbox. */
  kind: string
}

export type Inbox = {
  ok: boolean
  rows: InboundRow[]
  /** Replies nobody has marked as dealt with. The number worth a badge. */
  waiting: number
  /** Arrived in the last seven days, answered or not. */
  recent: number
  /** Reached this table but never reached the mailbox. The urgent number. */
  notForwarded: number
  /** Machine mail: DMARC and TLS reports, bounces, out-of-office. */
  machine: number
  error: string | null
}

/** Enough to work through in one sitting; the table is the record, not this. */
const LIMIT = 500

export async function loadInbox(): Promise<Inbox> {
  if (!admin) {
    return { ok: false, rows: [], waiting: 0, recent: 0, notForwarded: 0, machine: 0, error: 'service role is not configured' }
  }

  const { data, error } = await admin.from('mail_inbound')
    .select('id,from_address,from_name,to_address,subject,body_text,received_at,handled_at,forwarded,forward_error,kind')
    .order('received_at', { ascending: false })
    .limit(LIMIT)

  if (error) {
    return { ok: false, rows: [], waiting: 0, recent: 0, notForwarded: 0, machine: 0, error: error.message }
  }

  const rows: InboundRow[] = ((data ?? []) as unknown as Record<string, string | boolean | null>[]).map(r => ({
    id: String(r.id),
    from: String(r.from_address ?? ''),
    fromName: (r.from_name as string | null) ?? null,
    to: String(r.to_address ?? ''),
    subject: (r.subject as string | null) ?? null,
    body: (r.body_text as string | null) ?? null,
    receivedAt: String(r.received_at ?? ''),
    handledAt: (r.handled_at as string | null) ?? null,
    forwarded: typeof r.forwarded === 'boolean' ? r.forwarded : null,
    forwardError: (r.forward_error as string | null) ?? null,
    // Rows written before migration 0026 were all forwarded under the old
    // unconditional rule, so they are human mail by definition.
    kind: (r.kind as string | null) ?? 'reply',
  }))

  const weekAgo = Date.now() - 7 * 24 * 3600 * 1000
  return {
    ok: true,
    rows,
    // ONLY HUMAN MAIL COUNTS AS WAITING. A DMARC report is not a thing anybody
    // has to answer, and counting it would make this number mean nothing within
    // a week -- which is the whole reason `kind` exists.
    waiting: rows.filter(r => !r.handledAt && r.kind === 'reply').length,
    recent: rows.filter(r => Date.parse(r.receivedAt) >= weekAgo).length,
    // `=== false` and not `!r.forwarded`: null means not reported, which is not
    // the same fact as a forward that failed.
    notForwarded: rows.filter(r => r.forwarded === false).length,
    machine: rows.filter(r => r.kind !== 'reply').length,
    error: null,
  }
}

/**
 * Mark a reply dealt with, or put it back.
 *
 * Deliberately not a delete. The point of the table is that correspondence with
 * government offices is on the record, and a queue that empties by forgetting is
 * the inbox this replaced.
 */
export async function setHandled(id: string, handled: boolean, note?: string): Promise<boolean> {
  if (!admin || !/^[0-9a-f]{20}$/.test(id)) return false
  const { error } = await admin.from('mail_inbound')
    .update({
      handled_at: handled ? new Date().toISOString() : null,
      handled_note: handled ? (note?.trim().slice(0, 500) || null) : null,
    })
    .eq('id', id)
  return !error
}
