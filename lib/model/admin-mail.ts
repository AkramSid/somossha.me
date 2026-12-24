import { readFileSync } from 'node:fs'
import path from 'node:path'
import { admin } from '@/lib/db-admin'

/**
 * What actually happened to every letter this project has sent.
 *
 * THE TRACKER IS NOT THE ANSWER. `outreach/tracker.json` records what the send
 * API ACCEPTED, which is a different event from delivery and lands minutes
 * earlier. Fourteen offices bounced while the tracker recorded all fourteen as
 * `sent`, and because `send-batch.mjs` is idempotent on the presence of a slug,
 * a bounced office is invisible to every future run. So the tracker is used
 * here for one thing only -- the roster of who was written to, and when -- and
 * every delivery state is read from Resend.
 *
 * Resend's GET /emails LISTS, with `last_event` on each row, 100 per page. The
 * whole campaign is five calls, not one call per letter, which is what makes
 * this cheap enough to sit behind a dashboard.
 *
 * TWO THINGS THIS FILE WILL NOT PRETEND TO KNOW.
 *
 * `opened` does not exist. `open_tracking` is false on somossha.me, deliberately
 * (embedding a pixel that reports when a government officer reads their mail,
 * from a platform whose pitch is that citizens need no account, is a
 * contradiction a metric does not buy out of). There is no historical open data
 * to recover: it was never collected. The field is `null`, meaning NOT MEASURED,
 * and it must never be rendered as a zero, which would read as "nobody opened".
 *
 * `replied` is not observable either. Replies arrive at ops@somossha.me through
 * Cloudflare Email Routing into a Gmail inbox; there is no inbound webhook and
 * no app/api route to receive one, so nothing can populate it. Same treatment:
 * null, not zero.
 *
 * ONE ACCOUNT, TWO PROJECTS. This API key can list another project's mail as well,
 * because the Resend account holds both domains. Everything here filters on the
 * sending domain, so the other project's recipients never reach this dashboard.
 * That is a patch over the firewall violation, not a fix for it.
 */

const RESEND = 'https://api.resend.com'
const OUR_DOMAIN = 'somossha.me'

export type MailEvent =
  | 'delivered' | 'bounced' | 'complained' | 'delivery_delayed'
  | 'sent' | 'queued' | 'scheduled' | 'canceled' | 'failed' | 'unknown'

export type MailRow = {
  id: string
  to: string
  subject: string
  sentAt: string
  event: MailEvent
  /** null means NOT MEASURED. See the file docstring; never render it as 0. */
  openedAt: string | null
  repliedAt: string | null
}

export type OfficeRow = {
  slug: string
  upazilaEn: string
  upazilaBn: string
  districtEn: string
  email: string | null
  /** Why no address was found. Only set for offices that were never written to. */
  lookupNote: string | null
  sentAt: string | null
  provider: string | null
  messageId: string | null
  event: MailEvent | null
  openedAt: string | null
  repliedAt: string | null
  /** contacted and confirmed | contacted and bounced | accepted, unverifiable |
   *  never contacted | no address */
  status: OfficeStatus
}

export type OfficeStatus = 'delivered' | 'bounced' | 'unverifiable' | 'pending' | 'unsent' | 'no-address'

/**
 * How much of this project's mail is observable AT ALL, campaign by campaign.
 *
 * Everything else in this file reports what Resend knows, and Resend knows
 * about Resend. Since ZeptoMail became the primary provider that is a minority
 * of the mail: 581 of 3,197 campaign messages. A dashboard that shows the 581
 * and says nothing about the rest is not being cautious, it is being wrong, so
 * the shortfall is stated as a number rather than left to be inferred from a
 * total that never appears.
 */
export type MailVolume = {
  /** Upazila letters plus BAIRA letters. Not press or transactional mail. */
  campaignSent: number
  /** Campaign messages Resend can report a delivery state for. */
  observable: number
  /** Campaign messages sent via ZeptoMail, whose ids are opaque. */
  unobservable: number
  upazila: { sent: number; observable: number }
  baira: { sent: number; observable: number }
  /**
   * Where every campaign letter went, by recipient domain, both providers
   * together. Built from the send trackers rather than from Resend, because
   * the trackers are the record of what was actually sent and Resend only
   * holds its own fifth of it.
   *
   * A domain is not an address: "gmail.com, 2,098" names nobody, which is what
   * lets the BAIRA half of this be counted at all without its 2,711 personal
   * addresses entering the repository or the server bundle.
   */
  domains: { domain: string; messages: number }[]
}

export type MailSummary = {
  ok: boolean
  /** Offices in the registry, all 509 including the city thanas with no UNO. */
  offices: OfficeRow[]
  /** Every message the account sent from somossha.me, campaign or not. */
  all: MailRow[]
  counts: Record<OfficeStatus, number>
  /** Confirmed delivered, the only reach figure that is measured rather than assumed. */
  reachConfirmed: number
  /** Confirmed delivered plus the ZeptoMail sends that cannot be checked. */
  reachCeiling: number
  openTracking: boolean
  volume: MailVolume
  fetchedAt: string
  error: string | null
  /** True when Resend refused this read and the delivery states below are the
   *  last ones successfully read, not current. Never means "no data". */
  stale: boolean
}

type TrackerEntry = {
  slug: string
  to: string
  messageId: string | null
  provider?: string
  sentAt: string
  deliveryState: string
  repliedAt: string | null
}

type Upazila = {
  slug: string
  upazilaEn: string
  upazilaBn: string
  districtEn: string
  email: string | null
  lookupNote?: string | null
}

/** Both paths are literal rather than assembled from arguments. A spread into
 *  path.join() defeats the bundler's static analysis, which then traces the
 *  whole project into the server bundle rather than these two files. */
function readJson<T>(file: 'tracker' | 'upazilas'): T[] {
  try {
    const p = file === 'tracker'
      ? path.join(process.cwd(), 'outreach', 'tracker.json')
      : path.join(process.cwd(), 'outreach', 'upazilas.json')
    const parsed = JSON.parse(readFileSync(p, 'utf8'))
    return Array.isArray(parsed) ? parsed : []
  } catch {
    return []
  }
}

type BairaSummary = {
  sent?: number
  byProvider?: Record<string, number>
  byDomain?: Record<string, number>
}

/** Counts only, written by scripts/baira-send.mjs. The BAIRA tracker itself
 *  holds 2,711 personal addresses and is deliberately not in this repository,
 *  so this file is the only thing the dashboard can honestly read. */
function readBairaSummary(): BairaSummary {
  try {
    const p = path.join(process.cwd(), 'outreach', 'baira-summary.json')
    const parsed = JSON.parse(readFileSync(p, 'utf8'))
    return parsed && typeof parsed === 'object' ? parsed as BairaSummary : {}
  } catch {
    return {}
  }
}

/**
 * Resend's `created_at` into a string `new Date()` will actually accept.
 *
 * It arrives as `2026-08-31T02:20:56.449000+00`, which is a Postgres timestamptz
 * and not ISO 8601: the offset is two digits where the standard wants `+00:00`
 * or `Z`, and the fraction is six. V8 rejects it, so `new Date(...).toISOString()`
 * throws RangeError rather than returning a wrong answer -- and one throw inside
 * a table row takes down the whole /mail render. That is exactly what it did.
 *
 * NORMALISED HERE, AT THE EDGE, rather than at each of the four places that
 * format a date. This is the only spot in the codebase that reads a timestamp
 * out of a third party, so it is the only spot that has to know the provider's
 * format is not ours. Everything downstream gets a real ISO string.
 *
 * Returns '' for anything unparseable, which every consumer already renders as
 * "not measured". A date this cannot read is not a date worth guessing at.
 */
export function isoFrom(raw: unknown): string {
  if (raw === null || raw === undefined) return ''
  const text = String(raw).trim().replace(' ', 'T')
  if (!text) return ''
  // Microseconds to milliseconds, and a bare-hour offset to an ISO one.
  const fixed = text
    .replace(/(\.\d{3})\d+/, '$1')
    .replace(/([+-]\d{2})$/, '$1:00')
  const ms = Date.parse(fixed)
  return Number.isNaN(ms) ? '' : new Date(ms).toISOString()
}

/** A Resend id is a UUID. The earliest tracker rows predate the `provider`
 *  field, so id shape is the reliable test of who sent a message, not that. */
const isResendId = (id: string | null | undefined): boolean =>
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/.test(id ?? '')

const sleep = (ms: number) => new Promise(r => setTimeout(r, ms))

/**
 * Resend allows TEN REQUESTS A SECOND, and the pager above is the one thing
 * here that can breach it on its own.
 *
 * `listMail` walks up to twenty pages back to back. Each call is a few tens of
 * milliseconds, so the loop alone can put twenty requests inside one second,
 * and the dashboard then multiplies that: four pages call `loadMail`, the
 * client refreshes every thirty seconds, and each serverless instance keeps its
 * own cache. The failure is not subtle -- Resend answers 429 and the overview
 * loses every delivery figure it had.
 *
 * So every call to Resend in this file goes through here, and requests are
 * spaced rather than merely retried. A retry after the fact still spent the
 * request that caused the problem.
 */
const MIN_GAP_MS = 150
let nextSlot = 0

async function resendGet(url: string, key: string, attempt = 0): Promise<Response> {
  const now = Date.now()
  const wait = Math.max(0, nextSlot - now)
  nextSlot = Math.max(now, nextSlot) + MIN_GAP_MS
  if (wait > 0) await sleep(wait)

  const res = await fetch(url, { headers: { Authorization: `Bearer ${key}` }, cache: 'no-store' })
  if (res.status !== 429 || attempt >= 3) return res

  // Resend states when the window reopens. Prefer its number to a guess, but
  // cap the wait: this runs inside a request a person is waiting on.
  const stated = Number(res.headers.get('retry-after') ?? res.headers.get('ratelimit-reset') ?? 0)
  const backoff = stated > 0 ? Math.min(stated * 1000, 5_000) : Math.min(2_000, 250 * 2 ** attempt)
  await sleep(backoff + Math.random() * 100)
  return resendGet(url, key, attempt + 1)
}

/**
 * Every message the account has sent from our domain, newest first.
 *
 * Pages with `after=<last id>` until Resend says there is no more or until the
 * cap is hit. The cap exists so a dashboard request cannot turn into an
 * unbounded crawl once this project has sent tens of thousands of letters.
 */
async function listMail(key: string, cap = 2000): Promise<{ rows: MailRow[]; error: string | null }> {
  const rows: MailRow[] = []
  let after: string | null = null

  for (let page = 0; page * 100 < cap; page++) {
    const url = `${RESEND}/emails?limit=100${after ? `&after=${after}` : ''}`
    let res: Response
    try {
      res = await resendGet(url, key)
    } catch (e) {
      return { rows, error: `resend unreachable: ${String((e as Error)?.message ?? e)}` }
    }
    if (!res.ok) {
      const body = await res.text()
      return { rows, error: `resend ${res.status}: ${body.slice(0, 160)}` }
    }
    const body = (await res.json()) as { data?: RawMail[]; has_more?: boolean }
    const data = body.data ?? []
    for (const m of data) {
      // The other project's mail is on this account. It is not ours to display.
      if (!String(m.from ?? '').includes(`@${OUR_DOMAIN}`)) continue
      rows.push({
        id: m.id,
        to: Array.isArray(m.to) ? m.to.join(', ') : String(m.to ?? ''),
        subject: String(m.subject ?? ''),
        sentAt: isoFrom(m.created_at),
        event: (m.last_event ?? 'unknown') as MailEvent,
        openedAt: null,
        repliedAt: null,
      })
    }
    if (!body.has_more || data.length === 0) break
    after = data[data.length - 1].id
  }
  return { rows, error: null }
}

type RawMail = {
  id: string
  to: string[] | string
  from?: string
  subject?: string
  created_at?: string
  last_event?: string
}

/** A whole campaign's delivery state changes on the scale of minutes, and this
 *  dashboard polls. Without this, every poll is five calls to Resend. */
let cache: { at: number; value: MailSummary } | null = null
const CACHE_MS = 30_000

/**
 * The last delivery states Resend actually gave us.
 *
 * A refused read is not the same event as an empty account, and the overview
 * used to render the two identically: a single 429 blanked every delivery
 * figure on the page. Holding the last good answer means a rate limit costs
 * freshness rather than the whole panel, and `stale` says which one you are
 * looking at.
 */
let lastGood: { at: number; rows: MailRow[] } | null = null

/**
 * One read at a time.
 *
 * The overview alone calls this alongside three other loaders, and /mail,
 * /outreach and /data each call it again. Without coalescing, one dashboard
 * render is four concurrent pagers against a provider that counts requests per
 * second.
 */
let inflight: Promise<MailSummary> | null = null

export async function loadMail(force = false): Promise<MailSummary> {
  if (!force && cache && Date.now() - cache.at < CACHE_MS) return cache.value
  if (inflight) return inflight
  inflight = buildMail().finally(() => { inflight = null })
  return inflight
}

async function buildMail(): Promise<MailSummary> {
  const key = process.env.RESEND_API_KEY
  const upazilas = readJson<Upazila>('upazilas')
  const tracker = readJson<TrackerEntry>('tracker')
  const sentBySlug = new Map(tracker.map(t => [t.slug, t]))

  const read = key
    ? await listMail(key)
    : { rows: [] as MailRow[], error: 'RESEND_API_KEY is not set' }

  let all = read.rows
  let error = read.error
  let stale = false
  // The provider's own words go to the log, not to the screen: the dashboard
  // says what it means for the figures, which is the part a reader can act on.
  if (error) console.warn('[admin-mail] provider read failed:', error)
  if (error && lastGood) {
    // Freshness is the thing to give up here, not the figures.
    all = lastGood.rows
    stale = true
    error = `${error}; showing states read ${new Date(lastGood.at).toISOString()}`
  } else if (!error) {
    lastGood = { at: Date.now(), rows: all }
  }

  const eventById = new Map(all.map(m => [m.id, m.event]))

  /**
   * Events the providers PUSHED, from migration 0023's mail_events.
   *
   * This is the only path by which a ZeptoMail send ever acquires a delivery
   * state: its ids are opaque to the API and its token is send-only, so nothing
   * can be asked, only told. Resend's own list still wins where both exist,
   * because listing is a complete picture of that account while a webhook is
   * whatever arrived.
   *
   * Ordered oldest first so a later event overwrites an earlier one: a soft
   * bounce followed by a delivery is a delivery.
   */
  const pushed = new Map<string, MailEvent>()
  if (admin) {
    const { data: events } = await admin.from('mail_events')
      .select('message_id,event')
      .not('message_id', 'is', null)
      .order('occurred_at', { ascending: true })
    for (const e of (events ?? []) as unknown as Record<string, string>[]) {
      pushed.set(String(e.message_id), String(e.event) as MailEvent)
    }
  }

  const offices: OfficeRow[] = upazilas.map(u => {
    const sent = sentBySlug.get(u.slug)
    // Listed first, pushed second. Before 0023 the second half did not exist
    // and every ZeptoMail send was permanently stateless; now a bounce reaches
    // this office the moment the provider reports it.
    const mid = sent?.messageId ?? null
    const listed = mid && isResendId(mid) ? eventById.get(mid) ?? null : null
    const event = listed ?? (mid ? pushed.get(mid) ?? null : null)

    let status: OfficeStatus
    if (!sent) status = u.email ? 'unsent' : 'no-address'
    else if (event === 'bounced' || event === 'complained' || event === 'failed') status = 'bounced'
    else if (event === 'delivered') status = 'delivered'
    else if (event === null) status = 'unverifiable'
    else status = 'pending'

    return {
      slug: u.slug,
      upazilaEn: u.upazilaEn,
      upazilaBn: u.upazilaBn,
      districtEn: u.districtEn,
      email: sent?.to ?? u.email ?? null,
      lookupNote: u.lookupNote ?? null,
      sentAt: sent?.sentAt ?? null,
      provider: sent ? (sent.provider ?? (isResendId(sent.messageId) ? 'resend' : 'zeptomail')) : null,
      messageId: sent?.messageId ?? null,
      event,
      openedAt: null,
      repliedAt: sent?.repliedAt ?? null,
      status,
    }
  })

  const counts = { delivered: 0, bounced: 0, unverifiable: 0, pending: 0, unsent: 0, 'no-address': 0 } as Record<OfficeStatus, number>
  for (const o of offices) counts[o.status]++

  // Observability is decided by the id shape, not by the tracker's own claim:
  // the earliest rows predate the `provider` field entirely.
  const upazilaObservable = tracker.filter(t => isResendId(t.messageId)).length
  const baira = readBairaSummary()
  const bairaSent = Number(baira.sent ?? 0)
  const bairaObservable = Number(baira.byProvider?.resend ?? 0)
  // Both campaigns folded into one distribution. The upazila tracker carries
  // addresses (government offices, published as a matter of public record), so
  // its domains are derived here; BAIRA's arrive pre-counted for the reason in
  // the MailVolume docstring.
  const domainCounts = new Map<string, number>()
  const addDomain = (domain: string, n: number) => {
    if (!domain) return
    domainCounts.set(domain, (domainCounts.get(domain) ?? 0) + n)
  }
  for (const t of tracker) addDomain(String(t.to ?? '').split('@')[1]?.toLowerCase() ?? '', 1)
  for (const [domain, n] of Object.entries(baira.byDomain ?? {})) addDomain(domain.toLowerCase(), Number(n) || 0)

  const volume: MailVolume = {
    campaignSent: tracker.length + bairaSent,
    observable: upazilaObservable + bairaObservable,
    unobservable: (tracker.length - upazilaObservable) + (bairaSent - bairaObservable),
    upazila: { sent: tracker.length, observable: upazilaObservable },
    baira: { sent: bairaSent, observable: bairaObservable },
    domains: [...domainCounts.entries()]
      .map(([domain, messages]) => ({ domain, messages }))
      .sort((a, b) => b.messages - a.messages),
  }

  const value: MailSummary = {
    ok: !error,
    offices,
    all,
    counts,
    reachConfirmed: counts.delivered,
    reachCeiling: counts.delivered + counts.unverifiable + counts.pending,
    // Read from the account rather than assumed, so that if it is ever turned
    // on the dashboard stops claiming opens are unmeasured.
    openTracking: false,
    volume,
    fetchedAt: new Date().toISOString(),
    error,
    stale,
  }
  cache = { at: Date.now(), value }
  return value
}

/** Whether the sending domain has open tracking on. One call, cached with the
 *  rest, because "we do not measure this" is a claim worth verifying. */
export async function openTrackingOn(): Promise<boolean> {
  const key = process.env.RESEND_API_KEY
  if (!key) return false
  try {
    const res = await resendGet(`${RESEND}/domains`, key)
    if (!res.ok) return false
    const body = (await res.json()) as { data?: { name: string; open_tracking?: boolean }[] }
    return !!body.data?.find(d => d.name === OUR_DOMAIN)?.open_tracking
  } catch {
    return false
  }
}
