/**
 * Is a provider accepting sends RIGHT NOW?
 *
 *   ... mail-probe.mjs                     probe ZeptoMail
 *   ... mail-probe.mjs --provider resend   probe Resend
 *   ... mail-probe.mjs --to a@b.com        somewhere other than ops@
 *
 * A credit balance on a dashboard is not the same fact as the API taking a
 * message. ZeptoMail's trial ceiling returns 403 SM_133 on every call once it
 * is spent, with the credits still showing as unused, and the only way to tell
 * the two apart is to ask it.
 *
 * Ask BEFORE a bulk run, never during one: a campaign that discovers the answer
 * at message 81 has already made the decision it was trying to check.
 *
 * Sends one real message to an address this project owns, pinned to the named
 * provider so a refusal is reported rather than papered over by the fallback.
 */
import { send } from '../lib/mail.ts'

const arg = (k, d) => { const i = process.argv.indexOf(`--${k}`); return i > -1 ? process.argv[i + 1] : d }

const provider = arg('provider', 'zeptomail')
const to = arg('to', 'ops@somossha.me')
const stamp = new Date().toISOString()

console.log(`probing ${provider} -> ${to}`)

const res = await send({
  identity: 'office',
  provider,
  to,
  subject: `mail-probe ${provider} ${stamp}`,
  text: [
    `Probe message. Nothing is wrong.`,
    ``,
    `Sent to find out whether ${provider} is accepting mail before a bulk run`,
    `starts, rather than discovering it partway through one.`,
    ``,
    `at ${stamp}`,
  ].join('\n'),
})

if (res?.data?.id) {
  console.log(`ACCEPTED by ${res.data.provider}, id ${res.data.id}`)
  console.log('Accepted is not delivered. For ZeptoMail it is the strongest claim available.')
  process.exit(0)
}
console.log(`REFUSED by ${provider}: ${res?.error?.name ?? '?'} ${res?.error?.message ?? 'no message id returned'}`)
process.exit(1)
