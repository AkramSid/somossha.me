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

/**
 * ZeptoMail's shape: `{ event_name, event_message: { request_id, email_info },
 * event_data: { details } }`, with `hard bounce` and `soft bounce` as separate
 * event names rather than one event carrying a type.
 *
 * Several of these fields are documented loosely and the nesting is deep, so
 * every read is optional and a miss produces null rather than a throw. The full
 * payload is stored regardless.
 */
function fromZepto(body: Record<string, unknown>): Row[] {
  const msg = (body.event_message ?? {}) as Record<string, unknown>
  const info = (msg.email_info ?? {}) as Record<string, unknown>
  const data = (body.event_data ?? {}) as Record<string, unknown>
  const details = (data.details ?? {}) as Record<string, unknown>

  const name = String(body.event_name ?? '').toLowerCase().trim()
  const event = name.includes('bounce') ? 'bounced' : (name.replace(/\s+/g, '_') || 'unknown')

  // to: [{ email_address: { address } }]
  const toList = Array.isArray(info.to) ? info.to : []
  const first = (toList[0] ?? {}) as Record<string, unknown>
  const emailAddress = (first.email_address ?? {}) as Record<string, unknown>

  return [{
    id: newId(),
    provider: 'zeptomail',
    message_id: asText(msg.request_id),
    address: (asText(emailAddress.address) ?? asText(details.bounced_recipient))?.toLowerCase() ?? null,
    event,
    hard: name.includes('bounce') ? name.includes('hard') : null,
    reason: asText(details.reason) ?? asText(details.diagnostic_message) ?? null,
    occurred_at: when(details.time ?? body.processed_time),
    raw: body,
  }]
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
  } else if (sharedKey && sameSecret(url.searchParams.get('k') ?? '', sharedKey)) {
    provider = 'zeptomail'
  }
  if (!provider) return new Response('no', { status: 401 })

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
