import { Resend } from 'resend'

/**
 * Two sender identities. They are not interchangeable, and the difference is
 * not cosmetic:
 *
 *   citizen  somossha@  speaks TO a citizen about their own report. This is the
 *                       only address a member of the public should ever see.
 *   office   ops@       speaks TO an office on the record. Operations only.
 *
 * Each identity carries its own reply-to AND its own published contact address,
 * so ops@ can never surface in a citizen-facing footer. Hardcoding one shared
 * reply-to is exactly how an internal address ends up printed in public mail.
 */
export const IDENTITIES = {
  citizen: {
    from:    'সমস্যা Somossha <somossha@somossha.me>',
    replyTo: 'somossha@somossha.me',
    contact: 'somossha@somossha.me',
  },
  office: {
    from:    'সমস্যা <ops@somossha.me>',
    replyTo: 'ops@somossha.me',
    contact: 'ops@somossha.me',
  },
} as const

export type IdentityId = keyof typeof IDENTITIES

const key = process.env.RESEND_API_KEY
export const resend = key ? new Resend(key) : null

const zeptoToken = process.env.ZEPTOMAIL_TOKEN
export const mailEnabled = (): boolean => !!resend || !!zeptoToken

export type SendOpts = {
  /** Which voice this message is sent in. Decides from, reply-to and footer. */
  identity: IdentityId
  to: string | string[]
  /** Rare. Used once, for a press/institutional pitch cc'd to an organisation's
   *  own general inbox so the outreach is on their official record too. */
  cc?: string | string[]
  subject: string
  text: string
  /** Optional. Present means multipart, with `text` as the alternative. Never
   *  send HTML with no text part: clients and spam filters both penalise it. */
  html?: string
  /**
   * Files to attach, base64. Optional and deliberately rare.
   *
   * No transactional mail on this site attaches anything: a receipt links to
   * the report and the reply notice links to the token, because an attachment
   * from an unknown sender is the single strongest spam signal a cold message
   * can carry and neither of those mails can afford to land in a spam folder.
   * This exists for the outreach mail, which encloses a formal letter that a
   * government office is expected to file, and where a link is not a substitute
   * for a document.
   */
  attachments?: { filename: string; content: string }[]
}

/** 'সমস্যা <ops@somossha.me>' -> { address: 'ops@somossha.me', name: 'সমস্যা' } */
function parseFrom(nameAddr: string): { address: string; name?: string } {
  const m = nameAddr.match(/^(.*)<(.+)>$/)
  if (!m) return { address: nameAddr.trim() }
  return { address: m[2].trim(), name: m[1].trim() || undefined }
}

const toEmailAddress = (v: string | string[]) =>
  (Array.isArray(v) ? v : [v]).map(address => ({ email_address: { address } }))

const MIME_BY_EXT: Record<string, string> = {
  pdf: 'application/pdf',
  docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  png: 'image/png',
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
}

/** Same shape both providers are normalised into, plus which one actually sent. */
type SendResult =
  | { data: { id: string | null; provider: 'zeptomail' | 'resend' }; error: null }
  | { data: null; error: { message: string; name: string } }

/**
 * ZeptoMail (Zoho's transactional API) tried first, Resend as fallback. The two
 * ceilings are NOT the same kind of limit, which matters when a batch stalls:
 *
 *   Resend    ~200/day, resets at 00:00 UTC. Measured, not documented.
 *   ZeptoMail ~100 for the whole trial, and does NOT reset. Once spent it
 *             returns 403 SM_133 "Trial mail sending limit exceeded" on every
 *             call, with a misleading SMI_115 "per day limit exhausted"
 *             alongside it. Only Zoho's manual KYC review lifts this.
 *
 * So treat ZeptoMail as spent, not as sleeping: waiting for tomorrow buys back
 * Resend's 200 and nothing else. Fixing throughput means completing Zoho's
 * review or paying for a tier, not retrying.
 *
 * Both paths are normalised to the same { data: { id, provider } | null,
 * error } shape, so every caller's `res?.data?.id` / `res?.error` check keeps
 * working unchanged no matter which provider actually sent a given message.
 */
async function sendViaZepto(opts: SendOpts): Promise<SendResult> {
  const id = IDENTITIES[opts.identity]
  const body: Record<string, unknown> = {
    from: parseFrom(id.from),
    to: toEmailAddress(opts.to),
    reply_to: [{ address: id.replyTo }],
    subject: opts.subject,
    textbody: opts.text,
  }
  if (opts.cc) body.cc = toEmailAddress(opts.cc)
  if (opts.html) body.htmlbody = opts.html
  if (opts.attachments?.length) {
    body.attachments = opts.attachments.map(a => ({
      name: a.filename,
      content: a.content,
      mime_type: MIME_BY_EXT[a.filename.split('.').pop()?.toLowerCase() ?? ''] ?? 'application/octet-stream',
    }))
  }

  const res = await fetch('https://api.zeptomail.com/v1.1/email', {
    method: 'POST',
    headers: {
      Accept: 'application/json',
      'Content-Type': 'application/json',
      Authorization: zeptoToken as string,
    },
    body: JSON.stringify(body),
  })
  const json = await res.json().catch(() => null)
  if (!res.ok || json?.error) {
    const message = json?.error?.details?.[0]?.message ?? json?.error?.message ?? `HTTP ${res.status}`
    return { data: null, error: { message, name: json?.error?.code ?? String(res.status) } }
  }
  return { data: { id: json?.request_id ?? null, provider: 'zeptomail' }, error: null }
}

async function sendViaResend(opts: SendOpts): Promise<SendResult> {
  if (!resend) return { data: null, error: { message: 'RESEND_API_KEY is not set', name: 'no_provider' } }
  const id = IDENTITIES[opts.identity]
  const res = await resend.emails.send({
    from: id.from,
    to: opts.to,
    ...(opts.cc ? { cc: opts.cc } : {}),
    subject: opts.subject,
    text: opts.text,
    ...(opts.html ? { html: opts.html } : {}),
    ...(opts.attachments?.length ? { attachments: opts.attachments } : {}),
    replyTo: id.replyTo,
  })
  if (!res?.data?.id) {
    return { data: null, error: { message: res?.error?.message ?? 'no message id returned', name: res?.error?.name ?? 'unknown' } }
  }
  return { data: { id: res.data.id, provider: 'resend' }, error: null }
}

export async function send(opts: SendOpts): Promise<SendResult> {
  if (!zeptoToken && !resend) throw new Error('Neither ZEPTOMAIL_TOKEN nor RESEND_API_KEY is set')

  if (zeptoToken) {
    const first = await sendViaZepto(opts)
    if (first.data || !resend) return first
    return sendViaResend(opts) // ZeptoMail turned this one down; try the other provider before failing the send
  }
  return sendViaResend(opts)
}
