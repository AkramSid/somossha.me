import { Resend } from 'resend'

/**
 * Two sender identities, deliberately separate.
 *
 * CITIZEN  — everything sent to a person who filed a report. Never signed by a
 *            human name and never asks for identifying information back.
 * OFFICE   — right-of-reply correspondence, addressed to the office as an
 *            institution. Never to a named individual: Cyber Security
 *            Ordinance 2025 s.25 exposure sits on the operator, not the poster.
 *
 * Both require a working inbox behind ops@ before they are used in anger —
 * an office that cannot reply has not been given a right of reply.
 */
export const SENDERS = {
  CITIZEN: 'সমস্যা <somossha@somossha.me>',
  OFFICE:  'সমস্যা <ops@somossha.me>',
} as const

export const REPLY_TO = 'ops@somossha.me'

const key = process.env.RESEND_API_KEY
export const resend = key ? new Resend(key) : null

export async function send(opts: {
  from: (typeof SENDERS)[keyof typeof SENDERS]
  to: string
  subject: string
  text: string
}) {
  if (!resend) throw new Error('RESEND_API_KEY is not set')
  return resend.emails.send({ ...opts, replyTo: REPLY_TO })
}
