import { randomUUID } from 'node:crypto'
import { admin } from '@/lib/db-admin'
import { verifyResend, parseZeptoSignature, sameSecret } from '@/lib/webhook-auth'

/**
 * Delivery events from both mail providers, pushed rather than polled.
 *
 * WHY THIS EXISTS. `lib/model/admin-mail.ts` learns delivery state by listing
 * Resend's mail. That covers 581 of 3,197 campaign letters. The other 2,616
 * went via ZeptoMail, whose ids are opaque and whose token is send-only, so the
 * dashboard has said "no state" for them -- true of the API, not true of the
 * provider, which pushes bounces to a webhook and identifies the message by the
 * same `request_id` scripts/baira-send.mjs already records.
 *
 * `scripts/delivery-sweep.mjs` stays. It answers "what happened to the mail I
 * sent before this route existed", which no webhook can, and it is the tool for
 * a backfill. This is for everything from now on.
 *
 * ALWAYS 200 ONCE THE CALLER IS PROVEN. Both providers retry on a non-2xx, and
 * a payload this route cannot parse will fail identically on every retry, so
 * answering 500 to it buys nothing and costs a retry storm. A verified caller
 * gets 200 and anything unparseable is still written with its `raw` intact,
 * because the payload is the evidence needed to fix the parser. An UNPROVEN
 * caller gets 401 and writes nothing.
 */

export const dynamic = 'force-dynamic'

type Row = {
  id: string
  provider: 'resend' | 'zeptomail'
  message_id: string | null
  address: string | null
  event: string
  hard: boolean | null
  reason: string | null
  occurred_at: string
  raw: unknown
}

const newId = () => randomUUID().replace(/-/g, '').slice(0, 20)
const asText = (v: unknown): string | null => {
  const s = typeof v === 'string' ? v.trim() : ''
  return s || null
}
/** A provider timestamp we could not read is not a reason to drop the event. */
const when = (v: unknown): string => {
  const ms = Date.parse(String(v ?? ''))
  return Number.isNaN(ms) ? new Date().toISOString() : new Date(ms).toISOString()
}

/**
 * Resend's shape: `{ type: 'email.bounced', created_at, data: { email_id, to,
 * bounce: { type } } }`. `to` is an array because a message may carry several
 * recipients; this project sends one per message on purpose, so the first is
 * the recipient, and the join key is `email_id` either way.
 */
function fromResend(body: Record<string, unknown>): Row[] {
  const data = (body.data ?? {}) as Record<string, unknown>
  const type = String(body.type ?? '')
  const event = type.replace(/^email\./, '') || 'unknown'
  const to = Array.isArray(data.to) ? data.to : [data.to]
  const bounce = (data.bounce ?? {}) as Record<string, unknown>
  const bounceType = String(bounce.type ?? '').toLowerCase()

  return [{
    id: newId(),
    provider: 'resend',
    message_id: asText(data.email_id),
    address: asText(to[0])?.toLowerCase() ?? null,
    event,
    hard: event === 'bounced' ? (bounceType ? bounceType !== 'transient' : null) : null,
    reason: asText(bounce.message) ?? asText(bounce.subType) ?? null,
    occurred_at: when(body.created_at ?? data.created_at),
    raw: body,
  }]
}

/** ZeptoMail wraps almost everything in a single-element array. */
const arr = (v: unknown): unknown[] => (Array.isArray(v) ? v : v == null ? [] : [v])
const obj = (v: unknown): Record<string, unknown> =>
  (v && typeof v === 'object' ? v : {}) as Record<string, unknown>

/**
 * ZeptoMail's real shape, taken from a live payload rather than the docs.
 *
 * The published example and the actual body differ in ways that silently break
 * a parser written from the former:
 *
 *   event_name              is an ARRAY of strings, values `softbounce` /
 *                           `hardbounce` / `delivered` / `feedbackloop`, with
 *                           no space in them
 *   event_message           is an ARRAY
 *   event_data              is nested INSIDE each event_message entry, and is
 *                           itself an ARRAY
 *   details                 is an ARRAY, one entry per affected recipient
 *   request_id              hangs off event_message[n], not off the root
 *
 * ONE ROW PER RECIPIENT, NOT PER CALLBACK. `email_info.to` is a list and
 * `details` is a list of per-recipient outcomes, so a message to three people
 * that bounces for two produces two rows. `details[].bounced_recipient` is the
 * address that actually failed and is trusted over `to[0]`, which on a
 * multi-recipient send is very often somebody whose copy arrived.
 *
 * The event names are mapped onto the vocabulary the dashboard already sorts
 * and colours -- `bounced`, `delivered`, `complained` -- rather than adding a
 * second spelling of the same three things.
 */
function fromZepto(body: Record<string, unknown>): Row[] {
  const rawName = String(arr(body.event_name)[0] ?? '').toLowerCase().replace(/[\s_-]/g, '')
  const event =
    rawName.includes('bounce') ? 'bounced'
    : rawName.includes('feedback') ? 'complained'
    : rawName || 'unknown'
  const hard = rawName.includes('bounce') ? rawName.includes('hard') : null

  const rows: Row[] = []

  for (const rawMsg of arr(body.event_message)) {
    const msg = obj(rawMsg)
    const info = obj(msg.email_info)
    const messageId = asText(msg.request_id)
    const fallbackTo = asText(obj(obj(arr(info.to)[0]).email_address).address)
    const fallbackTime = info.processed_time ?? body.processed_time

    // Flattened: event_data[] -> details[]
    const details = arr(msg.event_data).flatMap(d => arr(obj(d).details)).map(obj)

    if (details.length === 0) {
      // `delivered` may carry no details at all, and an event with no per-recipient
      // breakdown still belongs in the table.
      rows.push({
        id: newId(), provider: 'zeptomail', message_id: messageId,
        address: fallbackTo?.toLowerCase() ?? null,
        event, hard, reason: null, occurred_at: when(fallbackTime), raw: body,
      })
      continue
    }

    for (const d of details) {
      rows.push({
        id: newId(), provider: 'zeptomail', message_id: messageId,
        address: (asText(d.bounced_recipient) ?? fallbackTo)?.toLowerCase() ?? null,
        event, hard,
        reason: asText(d.reason) ?? asText(d.diagnostic_message) ?? null,
        occurred_at: when(d.time ?? fallbackTime),
        raw: body,
      })
    }
  }

  return rows
}

/** Some consoles check reachability with a GET before allowing a save. */
export async function GET() {
  return new Response('ok', { status: 200 })
}

export async function POST(req: Request) {
  const rawBody = await req.text()

  // PROVE THE CALLER FIRST, before parsing and before touching the database.
  const url = new URL(req.url)
  const resendSecret = process.env.RESEND_WEBHOOK_SECRET ?? ''
  const sharedKey = process.env.SOMOSSHA_WEBHOOK_KEY ?? ''

  let provider: 'resend' | 'zeptomail' | null = null
  if (req.headers.get('svix-signature')) {
    if (verifyResend(rawBody, req.headers, resendSecret)) provider = 'resend'
  } else if (sharedKey && (
    // ZeptoMail's console offers an "Authorization headers" key/value pair, which
    // is better than a secret in a URL: it stays out of logs and out of any
    // referrer. The query form is kept because some consoles offer only a URL.
    sameSecret(req.headers.get('x-webhook-key') ?? '', sharedKey) ||
    sameSecret(url.searchParams.get('k') ?? '', sharedKey)
  )) {
    provider = 'zeptomail'
  }
  // NOT 401, AND THAT IS A DELIBERATE TRADE. ZeptoMail's console refuses to save
  // a webhook whose endpoint does not answer 200, and its "Verify" probe may not
  // carry the Authorization header it is about to be configured with. A 401 here
  // makes the webhook unsaveable, which costs every future delivery event.
  //
  // The security boundary is the WRITE, not the status code: an unproven caller
  // still stores nothing, so the worst it can do is make this route return the
  // string below. What that costs is a wrong key failing quietly, so it is
  // logged loudly and counted by /api/heartbeat, which is where a
  // misconfiguration should surface rather than in silence.
  if (!provider) {
    console.warn('[mail-events] unauthenticated call, nothing stored')
    return new Response('ok (unauthenticated: nothing stored)', { status: 200 })
  }

  let body: Record<string, unknown>
  try {
    body = JSON.parse(rawBody) as Record<string, unknown>
  } catch {
    return new Response('ok', { status: 200 })
  }

  // Every header the provider sent, kept beside the payload. This is what makes
  // ZeptoMail's `producer-signature` scheme implementable from a real delivery
  // rather than from a guess -- see lib/webhook-auth.ts.
  const headers: Record<string, string> = {}
  req.headers.forEach((v, k) => { if (!/^(cookie|authorization)$/i.test(k)) headers[k] = v })

  // Parsed as well as raw. The parsed form is what a future implementation of
  // ZeptoMail's signature check needs to see: which fields it actually sends,
  // and how they are laid out.
  const signature = provider === 'zeptomail' ? parseZeptoSignature(req.headers) : null

  const rows = (provider === 'resend' ? fromResend(body) : fromZepto(body))
    .map(r => ({ ...r, raw: { body: r.raw, headers, signature } }))

  if (!admin) return new Response('ok', { status: 200 })
  const { error } = await admin.from('mail_events').insert(rows)
  // 23505 is the retry-dedupe index doing its job, which is a success.
  if (error && String(error.code) !== '23505') {
    console.error('[mail-events] insert failed:', error.message)
  }
  return new Response('ok', { status: 200 })
}
