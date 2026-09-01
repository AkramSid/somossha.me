import { createHmac, timingSafeEqual } from 'node:crypto'

/**
 * Proving a webhook came from who it says it did.
 *
 * A webhook endpoint is a public URL that writes to the database, which is the
 * same sentence as "anon insert" if nothing checks the caller. 0022 exists
 * because that sentence was true of three tables, so these routes are built the
 * other way round: the write happens after the proof, or it does not happen.
 *
 * Two providers, two schemes, and they are not equally well specified.
 */

/** Constant-time, and false rather than throwing on a length mismatch. */
export function sameSecret(given: string, expected: string): boolean {
  if (!given || !expected) return false
  const a = Buffer.from(given)
  const b = Buffer.from(expected)
  return a.length === b.length && timingSafeEqual(a, b)
}

/**
 * Resend signs with Svix, which is documented and worth implementing properly
 * rather than pulling a dependency in for.
 *
 *   signed content = `${svix-id}.${svix-timestamp}.${raw body}`
 *   signature      = base64( HMAC-SHA256( base64decode(secret after whsec_), content ) )
 *
 * `svix-signature` carries a space-separated list of `v<version>,<signature>`,
 * because a secret being rotated means two valid signatures for a window. Any
 * v1 entry matching is a pass.
 *
 * THE TIMESTAMP IS CHECKED, and that is not ceremony. Without it a signed
 * request captured once is replayable for ever, and every one of these writes a
 * row. Five minutes is Svix's own tolerance.
 */
export function verifyResend(rawBody: string, headers: Headers, secret: string): boolean {
  const id = headers.get('svix-id')
  const ts = headers.get('svix-timestamp')
  const sig = headers.get('svix-signature')
  if (!id || !ts || !sig || !secret) return false

  const age = Math.abs(Date.now() / 1000 - Number(ts))
  if (!Number.isFinite(age) || age > 300) return false

  const key = Buffer.from(secret.replace(/^whsec_/, ''), 'base64')
  const expected = createHmac('sha256', key).update(`${id}.${ts}.${rawBody}`).digest('base64')

  // Any listed signature may be the live one during a rotation.
  return sig.split(' ').some(part => {
    const [version, value] = part.split(',')
    return version === 'v1' && !!value && sameSecret(value, expected)
  })
}

/**
 * ZeptoMail sends a `producer-signature` header carrying a timestamp, a
 * signature and an algorithm, computed over the notification with an
 * authentication key set in its console.
 *
 * WHAT IS NOT PINNED DOWN is the exact encoding: which bytes are signed, the
 * separator, and how the three parts are laid out in the header. Guessing at a
 * MAC construction and shipping it produces a check that looks like security
 * and passes whatever it happens to compute, which is worse than not having it,
 * so this does not guess.
 *
 * Until a real delivery shows the header's true shape, the URL carries a
 * 32-byte random secret instead. That is a bearer token over TLS, which is a
 * legitimate way to authenticate a webhook and is what several providers offer
 * as their only option. The route records every inbound header on the events it
 * accepts, so the first genuine ZeptoMail callback supplies exactly what is
 * needed to implement the signature properly and tighten this.
 *
 * This returns the parsed header rather than a verdict, so the caller can store
 * it. It deliberately does not return `true` for anything.
 */
export function parseZeptoSignature(headers: Headers): Record<string, string> | null {
  const raw = headers.get('producer-signature')
  if (!raw) return null
  const out: Record<string, string> = {}
  for (const part of raw.split(/[;,]\s*/)) {
    const at = part.indexOf('=')
    if (at > 0) out[part.slice(0, at).trim()] = part.slice(at + 1).trim()
  }
  return Object.keys(out).length ? out : { unparsed: raw }
}
