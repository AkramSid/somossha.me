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
    from:    'সমস্যা Somossha <ops@somossha.me>',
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
  subject: string
  text: string
  /** Optional. Present means multipart, with `text` as the alternative. Never
   *  send HTML with no text part: clients and spam filters both penalise it. */
  html?: string
}

export async function send(opts: SendOpts) {
  if (!resend) throw new Error('RESEND_API_KEY is not set')
  const id = IDENTITIES[opts.identity]
  return resend.emails.send({
    from: id.from,
    to: opts.to,
    subject: opts.subject,
    text: opts.text,
    ...(opts.html ? { html: opts.html } : {}),
    replyTo: id.replyTo,
  })
}
