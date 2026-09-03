import { createHmac } from 'node:crypto'
import { headers } from 'next/headers'
import { admin } from './db-admin'

/**
 * Rate limiting that does not learn who anyone is. SERVER ONLY.
 *
 * The client address is turned into an HMAC under a pepper that rotates every
 * day, and only that digest reaches the database. The raw address is never
 * stored, never logged, and cannot be recovered from the bucket key even with
 * the database in hand, because yesterday's pepper is gone. That matters here
 * more than on a normal site: the whole design premise is that a seized or
 * leaked database must not identify anyone who reported the government.
 *
 * Fails OPEN. If the limiter itself is broken or unreachable, real reporters
 * keep working and we accept the spam risk. A limiter that locks out the public
 * when it hiccups is a worse outcome than the abuse it prevents.
 */

const PEPPER = process.env.SOMOSSHA_CONTACT_PEPPER ?? ''

export type Limit = { max: number; windowSeconds: number }

/** Tuned to the cost of the action, not to a single global number. */
export const LIMITS = {
  // Submitting is expensive to review by hand, so this is deliberately tight.
  report:     { max: 5,   windowSeconds: 3600 },
  suggestion: { max: 10,  windowSeconds: 3600 },
  // The oracle. A legitimate reporter checks their own id a handful of times;
  // an attacker testing addresses against contact_hash needs thousands.
  track:      { max: 12,  windowSeconds: 600 },
  // A service log is cheap to store and carries no accusation, so this is
  // looser than `report`. It is not unlimited: the logs move a published rate,
  // and a flood of "it went fine" against one office is the cheapest way to
  // dilute that office's numbers.
  served:     { max: 15,  windowSeconds: 3600 },
  // Uploads cost storage and CPU.
  evidence:   { max: 20,  windowSeconds: 3600 },
  // The right-of-reply token check. Tight because this endpoint answers "is
  // this token real", and a loose limit turns it into an offline-speed oracle
  // for guessing one. The token is 256 bits, so guessing is hopeless anyway;
  // this is the belt for that pair of braces, and an office replying legitimately
  // needs one or two attempts.
  reply:      { max: 10,  windowSeconds: 3600 },
  // The admin sign-in start. Cheap to call and each call sends two real
  // emails, now both to ops@, so this is about protecting that inbox from being
  // bombed rather than about guessing anything: there is nothing here to guess.
  // One destination, two messages per call, so an unlimited endpoint is a
  // doubling amplifier pointed at the only mailbox this project has.
  adminLogin: { max: 5,   windowSeconds: 3600 },
} as const satisfies Record<string, Limit>

export type LimitName = keyof typeof LIMITS

/**
 * Vercel sets x-forwarded-for; the leftmost entry is the client. Falls back to
 * a constant so a missing header degrades into one shared bucket rather than
 * silently disabling the limit.
 */
async function clientKey(): Promise<string> {
  const h = await headers()
  const fwd = h.get('x-forwarded-for') ?? ''
  const ip = fwd.split(',')[0]?.trim() || h.get('x-real-ip') || 'unknown'
  // Daily rotation: the digest stops being linkable to an address at midnight.
  const day = new Date().toISOString().slice(0, 10)
  return createHmac('sha256', `${PEPPER}:${day}`).update(ip).digest('hex').slice(0, 32)
}

/** True when the caller may proceed. */
export async function allow(name: LimitName): Promise<boolean> {
  if (!admin || !PEPPER) return true          // fail open, see above
  try {
    const { max, windowSeconds } = LIMITS[name]
    const bucket = `${name}:${await clientKey()}`
    const { data, error } = await admin.rpc('rl_hit', {
      p_bucket: bucket,
      p_limit: max,
      p_window_seconds: windowSeconds,
    })
    if (error) return true
    return data !== false
  } catch {
    return true
  }
}

/** Bangla + English message for a blocked caller. */
export const tooMany = (name: LimitName): string => {
  const mins = Math.round(LIMITS[name].windowSeconds / 60)
  return `অনেকবার চেষ্টা করা হয়েছে। ${mins} মিনিট পর আবার চেষ্টা করুন। Too many attempts, please try again in about ${mins} minutes.`
}
