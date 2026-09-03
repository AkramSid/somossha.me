import { randomUUID } from 'node:crypto'
import { admin } from '@/lib/db-admin'
import { sameSecret } from '@/lib/webhook-auth'

/**
 * Replies, arriving somewhere the system can see them.
 *
 * Mail to ops@somossha.me routes through Cloudflare into a personal Gmail
 * inbox, and that was the end of it: 486 offices and 2,711 agencies were
 * written to, and anything they sent back existed only there, visible to one
 * person opening one mailbox. Right-of-reply is a promise this site makes on
 * every report page, and a promise kept in a private inbox is not observable by
 * anyone, including whoever has to answer it.
 *
 * A Cloudflare Email Worker posts each message here. FORWARDING STAYS ON: this
 * is an additional destination, never a replacement, because a correspondence
 * path that depends on this route being up is a path that silently loses letters
 * during a deploy. The inbox remains the system of record; this makes the queue
 * visible and countable.
 *
 * AUTHENTICATED BY SHARED SECRET, constant-time. The worker is the only caller,
 * both ends are ours, and there is no signing scheme to honour -- so the check
 * is a header, and an unproven caller writes nothing. Without the secret
 * configured the route is closed rather than open, the same fail-closed rule
 * `/data/<set>` follows.
 *
 * TEXT ONLY. Arbitrary HTML from an unknown sender rendered on an admin page is
 * a sanitising problem this does not need; the plain part carries what a reply
 * says. The worker sends a bounded amount of it and this bounds it again, so a
 * mail bomb costs a row and not a table.
 */

export const dynamic = 'force-dynamic'

const MAX_BODY = 100_000
const MAX_SUBJECT = 500

/** See migrations 0026 and 0027. Anything unrecognised is treated as human mail,
 *  which is the same direction the worker's classifier errs in and for the same
 *  reason.
 *
 *  `self` must stay in this list. The coercion below is a floor, not a filter:
 *  a kind missing from here does not fall through, it becomes `reply`. So
 *  omitting `self` would take the worker's "this is our own preview coming
 *  back" and record it as a letter from a person, which is the precise bug
 *  0027 exists to end. */
const KINDS = ['reply', 'report', 'bounce', 'auto', 'self']

const trim = (v: unknown, max: number): string | null => {
  const s = typeof v === 'string' ? v.trim() : ''
  return s ? s.slice(0, max) : null
}

/**
 * STRIPPED HERE AS WELL AS IN THE WORKER, and the duplication is the point.
 *
 * Both halves of the admin sign-in are mailed to ops@, and an office answering
 * a reply notice quotes the token-bearing original below its answer -- so both
 * arrive as ordinary inbound mail. The rule for both credentials is that only
 * the SHA-256 is stored, so writing the raw value into `body_text` breaks the
 * one property they rest on.
 *
 * The worker redacts first. This is not a belt-and-braces flourish: the worker
 * is pasted into a Cloudflare dashboard by hand and deployed on its own
 * schedule, so at any moment the deployed copy may be older than this file.
 * This endpoint is the boundary that actually writes the row, and a boundary
 * that trusts its only caller to have been updated is a boundary in name only.
 */
const TOKEN_IN_URL = /([?&]t=)[A-Za-z0-9_-]{43}/g
const redactTokens = (v: string | null): string | null =>
  v === null ? null : v.replace(TOKEN_IN_URL, '$1[redacted]')

export async function POST(req: Request) {
  const key = process.env.SOMOSSHA_WEBHOOK_KEY ?? ''
  if (!key) return new Response('no', { status: 401 })
  if (!sameSecret(req.headers.get('x-inbound-key') ?? '', key)) {
    return new Response('no', { status: 401 })
  }

  let body: Record<string, unknown>
  try {
    body = (await req.json()) as Record<string, unknown>
  } catch {
    return new Response('bad json', { status: 400 })
  }

  const from = trim(body.from, 320)
  const to = trim(body.to, 320)
  if (!from || !to) return new Response('from and to are required', { status: 400 })

  if (!admin) return new Response('not configured', { status: 503 })

  const { error } = await admin.from('mail_inbound').insert({
    id: randomUUID().replace(/-/g, '').slice(0, 20),
    message_id: trim(body.messageId, 998),
    from_address: from.toLowerCase(),
    from_name: trim(body.fromName, 200),
    to_address: to.toLowerCase(),
    subject: redactTokens(trim(body.subject, MAX_SUBJECT)),
    body_text: redactTokens(trim(body.text, MAX_BODY)),
    size_bytes: Number.isFinite(Number(body.size)) ? Number(body.size) : null,
    // Deliberately three-valued. `undefined` from an older worker stores null,
    // meaning "not reported", which must never render as a failed delivery.
    forwarded: typeof body.forwarded === 'boolean' ? body.forwarded : null,
    forward_error: trim(body.forwardError, 300),
    // Constrained here as well as in the worker, because this endpoint is
    // public: an unknown value must not become a fifth kind nothing filters on.
    kind: KINDS.includes(String(body.kind)) ? String(body.kind) : 'reply',
  })

  // Cloudflare redelivers on a non-2xx, and the same reply arriving twice is
  // caught by the Message-ID index. Reporting that as an error would make the
  // worker retry a message already safely stored.
  if (error && String(error.code) !== '23505') {
    console.error('[inbound] insert failed:', error.message)
    return new Response('store failed', { status: 500 })
  }
  return new Response('ok', { status: 200 })
}
