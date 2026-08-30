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

/**
 * ZeptoMail (Zoho's transactional API). Used ahead of Resend when configured:
 * Resend's free tier caps at 100 sends/day, which the UNO outreach batch and
 * press pitches blow through immediately; ZeptoMail is pay-per-credit with no
 * daily ceiling. Normalised to the same { data: { id } | null, error } shape
 * Resend returns, so every caller's `res?.data?.id` / `res?.error` check works
 * unchanged regardless of which provider actually sent the mail.
 */
async function sendViaZepto(opts: SendOpts) {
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
  return { data: { id: json?.request_id ?? null }, error: null }
}

export async function send(opts: SendOpts) {
  if (zeptoToken) return sendViaZepto(opts)

  if (!resend) throw new Error('Neither ZEPTOMAIL_TOKEN nor RESEND_API_KEY is set')
  const id = IDENTITIES[opts.identity]
  return resend.emails.send({
    from: id.from,
    to: opts.to,
    ...(opts.cc ? { cc: opts.cc } : {}),
    subject: opts.subject,
    text: opts.text,
    ...(opts.html ? { html: opts.html } : {}),
    ...(opts.attachments?.length ? { attachments: opts.attachments } : {}),
    replyTo: id.replyTo,
  })
}
