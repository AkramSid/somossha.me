import { createCipheriv, createDecipheriv, createHmac, randomBytes, timingSafeEqual } from 'node:crypto'

/**
 * Reporter contact handling. SERVER ONLY, never import from a client component.
 *
 * The brief asks for two things that pull in opposite directions: the reporter
 * must be able to get a copy and later claim their report, and the operator must
 * be able to co-operate with a genuine investigation, but a plaintext column of
 * "people who reported the government" is a target list. For this subject matter
 * that is a safety question, not a compliance one: a database dump or a seized
 * server would expose every reporter at once.
 *
 * So each address is stored twice, in two forms, neither of them readable:
 *
 *   contact_hash    HMAC-SHA256(normalised email, PEPPER)
 *                   Deterministic, so "claim my report" works by re-deriving and
 *                   comparing. Not reversible, so the column is useless to a
 *                   thief and useless as a mailing list.
 *
 *   contact_sealed  AES-256-GCM(email) under a key that lives in the environment,
 *                   NOT in the database. Lawful process can be honoured by
 *                   decrypting one specific record. A stolen database cannot be,
 *                   because the key was never in it.
 *
 * Secrets absent → contact is simply not stored; the submission still succeeds.
 * Failing closed is the only safe default. The alternative is silently writing
 * plaintext because someone forgot an environment variable.
 */

const PEPPER = process.env.SOMOSSHA_CONTACT_PEPPER
const KEY_B64 = process.env.SOMOSSHA_CONTACT_KEY

function key(): Buffer | null {
  if (!KEY_B64) return null
  const k = Buffer.from(KEY_B64, 'base64')
  // A short key would silently weaken every record, so refuse rather than pad.
  return k.length === 32 ? k : null
}

export const contactEnabled = (): boolean => !!PEPPER && !!key()

/**
 * Lowercase + trim. Gmail dot/plus tricks are deliberately NOT normalised away:
 * the reporter must be able to reproduce exactly what they typed in order to
 * claim the report later.
 */
export const normaliseEmail = (e: string): string => e.trim().toLowerCase()

export function contactHash(email: string): string | null {
  if (!PEPPER) return null
  return createHmac('sha256', PEPPER).update(normaliseEmail(email)).digest('hex')
}

/** Constant-time compare, so claim attempts cannot be timed to probe for a hash. */
export function hashMatches(email: string, stored: string | null | undefined): boolean {
  if (!stored) return false
  const h = contactHash(email)
  if (!h) return false
  const a = Buffer.from(h, 'hex')
  const b = Buffer.from(stored, 'hex')
  if (a.length !== b.length || a.length === 0) return false
  return timingSafeEqual(a, b)
}

/** iv(12) then tag(16) then ciphertext, base64-encoded. */
export function seal(email: string): string | null {
  const k = key()
  if (!k) return null
  const iv = randomBytes(12)
  const c = createCipheriv('aes-256-gcm', k, iv)
  const ct = Buffer.concat([c.update(normaliseEmail(email), 'utf8'), c.final()])
  return Buffer.concat([iv, c.getAuthTag(), ct]).toString('base64')
}

/**
 * Reverse of seal(). Every call hands a reporter's identity to someone, so the
 * caller must record why. There is no bulk variant on purpose, and there should
 * never be one, a loop over this function is the failure mode the design exists
 * to prevent.
 */
export function unseal(blob: string): string | null {
  const k = key()
  if (!k) return null
  try {
    const raw = Buffer.from(blob, 'base64')
    const d = createDecipheriv('aes-256-gcm', k, raw.subarray(0, 12))
    d.setAuthTag(raw.subarray(12, 28))
    return Buffer.concat([d.update(raw.subarray(28)), d.final()]).toString('utf8')
  } catch {
    return null   // wrong key or tampered blob, both mean "cannot honour this"
  }
}
