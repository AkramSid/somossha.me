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
export const mailEnabled = (): boolean => !!resend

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

export async function send(opts: SendOpts) {
  if (!resend) throw new Error('RESEND_API_KEY is not set')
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
