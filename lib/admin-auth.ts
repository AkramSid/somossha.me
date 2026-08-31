import { createHash, randomBytes } from 'node:crypto'
import { cookies } from 'next/headers'
import { admin } from './db-admin'
import { send } from './mail'

/**
 * Sign-in for xtx.somossha.me. No password, no third-party auth provider.
 *
 * Two links go out on every attempt: one to ops@somossha.me, one to
 * developer@pliho.com. BOTH must be clicked within 30 minutes before either
 * one opens the dashboard -- whichever click lands second is the one that
 * mints the session, in whatever browser that click happens in. A session
 * lasts 30 days, so this pair of clicks happens roughly monthly, which is the
 * "2FA once a month" this was asked for: a single compromised inbox is not
 * enough on its own, on every sign-in, not only sometimes.
 *
 * Same discipline as app/[lang]/reply/[token]/actions.ts: 32 random bytes,
 * base64url, only the SHA-256 ever touches the database, and the raw value
 * exists in exactly one place, the email it was sent in.
 */

const hash = (raw: string): string => createHash('sha256').update(raw).digest('hex')
const newToken = (): string => randomBytes(32).toString('base64url')

/** Anything else is a forgery, a truncated link, or a stale one from before a redeploy. */
const TOKEN_RE = /^[A-Za-z0-9_-]{43}$/

export const ADMIN_LOGIN_EMAIL = 'ops@somossha.me'
export const ADMIN_FACTOR_EMAIL = 'developer@pliho.com'

const SESSION_DAYS = 30
const CHALLENGE_MINUTES = 30
const COOKIE = 'xtx_session'

const adminUrl = (): string => process.env.NEXT_PUBLIC_ADMIN_URL || 'https://xtx.somossha.me'

/**
 * Starts a sign-in: mails both halves at once. Either may be clicked first.
 *
 * The failure REASON comes back, because the three ways this can fail need
 * three different things done about them and the page used to name all three
 * at once. A sign-in that said "the database is unreachable, or the providers
 * are out of quota" was, in fact, neither: the database was fine and one
 * provider had capacity, but ZEPTOMAIL_TOKEN was never set in production, so
 * the only path left was the one Resend had already capped for the day. That
 * took a shell session to work out from a message that had already listed the
 * wrong two causes.
 */
export type ChallengeFail = 'no-db' | 'db-write' | 'mail'

export async function startChallenge(): Promise<{ ok: boolean; reason?: ChallengeFail }> {
  if (!admin) return { ok: false, reason: 'no-db' }

  const loginToken = newToken()
  const factorToken = newToken()
  const expiresAt = new Date(Date.now() + CHALLENGE_MINUTES * 60_000).toISOString()

  const { error } = await admin.from('admin_challenges').insert({
    login_hash: hash(loginToken),
    factor_hash: hash(factorToken),
    expires_at: expiresAt,
  })
  if (error) return { ok: false, reason: 'db-write' }

  const base = adminUrl()
  const loginUrl = `${base}/verify/login?t=${loginToken}`
  const factorUrl = `${base}/verify/factor?t=${factorToken}`

  // Both go out regardless of which inbox is checked first. Neither message
  // says what the other token is, only that it exists and is required.
  const [loginRes, factorRes] = await Promise.allSettled([
    send({
      identity: 'office',
      to: ADMIN_LOGIN_EMAIL,
      subject: 'somossha.me admin sign-in',
      text: [
        `Sign in: ${loginUrl}`,
        ``,
        `Expires in ${CHALLENGE_MINUTES} minutes. A second approval from`,
        `developer@pliho.com is also required before this opens the dashboard.`,
        ``,
        `Didn't request this? Ignore it. Nothing happens without both clicks.`,
      ].join('\n'),
    }),
    send({
      identity: 'office',
      to: ADMIN_FACTOR_EMAIL,
      subject: 'somossha.me admin sign-in — second approval needed',
      text: [
        `Someone is signing in to the somossha.me admin dashboard as ${ADMIN_LOGIN_EMAIL}.`,
        ``,
        `Approve: ${factorUrl}`,
        ``,
        `Expires in ${CHALLENGE_MINUTES} minutes.`,
        `Didn't expect this? Ignore it. Nothing happens without this click.`,
      ].join('\n'),
    }),
  ])

  // Neither link is usable if either mail never left -- both clicks are
  // required, so one silently-lost email strands the other one forever. A
  // dead challenge row is harmless (it just expires unused), but reporting
  // "Sent" when nothing sent is not: this is the same shape of bug the
  // pre-migration insert failure was, just one layer further out.
  const loginOk = loginRes.status === 'fulfilled' && !loginRes.value.error
  const factorOk = factorRes.status === 'fulfilled' && !factorRes.value.error
  if (!loginOk || !factorOk) return { ok: false, reason: 'mail' }

  return { ok: true }
}

export type ConsumeResult = 'activated' | 'waiting' | 'invalid'

/**
 * Consumes one half of a challenge. If the other half is already in, mints
 * and sets the session cookie in THIS browser.
 *
 * No replay: `login_at`/`factor_at` are set exactly once, and a second click
 * on the same link (mail client pre-fetch, a forwarded link, hitting back)
 * reads as invalid rather than re-arming an already-spent half.
 */
export async function consumeChallenge(raw: string, kind: 'login' | 'factor'): Promise<ConsumeResult> {
  if (!TOKEN_RE.test(raw) || !admin) return 'invalid'

  const col = kind === 'login' ? 'login_hash' : 'factor_hash'
  const atCol = kind === 'login' ? 'login_at' : 'factor_at'
  const otherAtCol = kind === 'login' ? 'factor_at' : 'login_at'

  const { data: row } = await admin
    .from('admin_challenges')
    .select('login_at,factor_at,expires_at')
    .eq(col, hash(raw))
    .maybeSingle()
  if (!row) return 'invalid'
  if (new Date(String(row.expires_at)) < new Date()) return 'invalid'
  if (row[atCol]) return 'invalid' // already spent

  const { error } = await admin
    .from('admin_challenges')
    .update({ [atCol]: new Date().toISOString() })
    .eq(col, hash(raw))
  if (error) return 'invalid'

  if (!row[otherAtCol]) return 'waiting'

  await mintSession()
  return 'activated'
}

async function mintSession(): Promise<void> {
  if (!admin) return
  const token = newToken()
  const expiresAt = new Date(Date.now() + SESSION_DAYS * 86_400_000)

  const { error } = await admin
    .from('admin_sessions')
    .insert({ token_hash: hash(token), expires_at: expiresAt.toISOString() })
  if (error) return

  const jar = await cookies()
  jar.set(COOKIE, token, {
    httpOnly: true,
    secure: true,
    sameSite: 'lax',
    path: '/',
    expires: expiresAt,
  })
}

/** True if the browser holds a live, unrevoked, unexpired session. */
export async function currentSession(): Promise<boolean> {
  if (!admin) return false
  const jar = await cookies()
  const token = jar.get(COOKIE)?.value
  if (!token || !TOKEN_RE.test(token)) return false

  const { data } = await admin
    .from('admin_sessions')
    .select('expires_at,revoked_at')
    .eq('token_hash', hash(token))
    .maybeSingle()
  if (!data || data.revoked_at) return false
  return new Date(String(data.expires_at)) > new Date()
}

export async function destroySession(): Promise<void> {
  const jar = await cookies()
  const token = jar.get(COOKIE)?.value
  if (token && admin) {
    await admin
      .from('admin_sessions')
      .update({ revoked_at: new Date().toISOString() })
      .eq('token_hash', hash(token))
  }
  jar.delete(COOKIE)
}
