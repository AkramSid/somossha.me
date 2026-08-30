import { readFileSync } from 'node:fs'
import path from 'node:path'
import { admin } from '@/lib/db-admin'

/**
 * Everything the admin dashboard shows, gathered from three places:
 *
 *   traffic   the `visits`/`traffic_daily` machinery from migration 0020,
 *             plus `hourly_hits` from 0021 for the last 24 hours.
 *   reports   `reports.created_at`, read straight -- this is the
 *             service-role client, RLS does not apply, and the count here is
 *             cheap at the site's current scale. Worth an aggregate view if
 *             that ever stops being true.
 *   outreach  outreach/tracker.json, the same file scripts/outreach.mjs
 *             writes and reads. It is committed to the repo (not gitignored)
 *             specifically so it ships in the deployed bundle and a server
 *             route can read it, the same way lib/evidence.ts's watermark
 *             font does -- see outputFileTracingIncludes in next.config.ts.
 */

export type DailyPoint = { date: string; count: number }

export type Growth = {
  today: number
  yesterday: number
  week: number
  prevWeek: number
  weekPct: number | null
  month: number
  prevMonth: number
  monthPct: number | null
  year: number
  prevYear: number
  yearPct: number | null
  total: number
  daily14: DailyPoint[]
  /** The full series this Growth was built from, sorted ascending. What a
   *  custom range sums over -- daily14 is only ever the last 14 days of it. */
  full: DailyPoint[]
}

export type AdminStats = {
  ok: boolean
  visitors: Growth
  pageviews: Growth
  hourly24: DailyPoint[] // label is the hour, e.g. "14:00"
  reports: Growth
  hidden: number
  replied: number
  outreach: {
    sent: Growth
    delivered: number
    replied: number
    replyRatePct: number | null
    daily14: DailyPoint[] // sent per day
  }
}

/** Percent change, rounded to one decimal. Null rather than Infinity/NaN when
 *  there was nothing to grow from -- "new" is a different claim than "up". */
function pct(curr: number, prev: number): number | null {
  if (prev === 0) return curr === 0 ? 0 : null
  return Math.round(((curr - prev) / prev) * 1000) / 10
}

const dayKey = (iso: string): string => iso.slice(0, 10)
const daysAgo = (n: number): string => new Date(Date.now() - n * 86_400_000).toISOString().slice(0, 10)

/** Builds every figure in `Growth` from a { day: count } map. `counts` may
 *  hold dates outside any of these windows; only the relevant slices are read. */
function growthFrom(counts: Map<string, number>): Growth {
  const sumRange = (fromInclusive: string, toExclusive: string): number => {
    let total = 0
    for (const [day, n] of counts) if (day >= fromInclusive && day < toExclusive) total += n
    return total
  }
  const today = daysAgo(0)
  const tomorrow = new Date(Date.now() + 86_400_000).toISOString().slice(0, 10)

  const week = sumRange(daysAgo(6), tomorrow)
  const prevWeek = sumRange(daysAgo(13), daysAgo(6))
  const month = sumRange(daysAgo(29), tomorrow)
  const prevMonth = sumRange(daysAgo(59), daysAgo(29))
  const year = sumRange(daysAgo(364), tomorrow)
  const prevYear = sumRange(daysAgo(729), daysAgo(364))

  let total = 0
  for (const n of counts.values()) total += n

  const daily14: DailyPoint[] = []
  for (let i = 13; i >= 0; i--) {
    const d = daysAgo(i)
    daily14.push({ date: d, count: counts.get(d) ?? 0 })
  }

  const full: DailyPoint[] = [...counts.entries()]
    .map(([date, count]) => ({ date, count }))
    .sort((a, b) => a.date.localeCompare(b.date))

  return {
    today: counts.get(today) ?? 0,
    yesterday: counts.get(daysAgo(1)) ?? 0,
    week, prevWeek, weekPct: pct(week, prevWeek),
    month, prevMonth, monthPct: pct(month, prevMonth),
    year, prevYear, yearPct: pct(year, prevYear),
    total,
    daily14,
    full,
  }
}

const ZERO_GROWTH: Growth = growthFrom(new Map())

async function traffic(): Promise<{ visitors: Growth; pageviews: Growth; hourly24: DailyPoint[] }> {
  if (!admin) return { visitors: ZERO_GROWTH, pageviews: ZERO_GROWTH, hourly24: [] }

  const { data: daily } = await admin
    .from('traffic_daily')
    .select('day,visitors,pageviews')
    .gte('day', daysAgo(730))

  const visitorCounts = new Map<string, number>()
  const pageviewCounts = new Map<string, number>()
  for (const row of daily ?? []) {
    const d = dayKey(String(row.day))
    visitorCounts.set(d, Number(row.visitors) || 0)
    pageviewCounts.set(d, Number(row.pageviews) || 0)
  }

  const since = new Date(Date.now() - 24 * 3600_000).toISOString()
  const { data: hourly } = await admin
    .from('hourly_hits')
    .select('bucket,hits')
    .gte('bucket', since)
    .order('bucket', { ascending: true })

  const hourly24: DailyPoint[] = (hourly ?? []).map(r => ({
    date: new Date(String(r.bucket)).toISOString().slice(11, 16),
    count: Number(r.hits) || 0,
  }))

  return { visitors: growthFrom(visitorCounts), pageviews: growthFrom(pageviewCounts), hourly24 }
}

async function reportGrowth(): Promise<{ growth: Growth; hidden: number; replied: number }> {
  if (!admin) return { growth: ZERO_GROWTH, hidden: 0, replied: 0 }

  const { data } = await admin.from('reports').select('created_at,state,replied_at').limit(20000)
  const counts = new Map<string, number>()
  let hidden = 0
  let replied = 0
  for (const r of data ?? []) {
    const d = dayKey(String(r.created_at))
    counts.set(d, (counts.get(d) ?? 0) + 1)
    if (r.state === 'hidden') hidden++
    if (r.replied_at) replied++
  }
  return { growth: growthFrom(counts), hidden, replied }
}

type TrackerEntry = {
  slug: string
  to: string
  messageId: string | null
  sentAt: string
  deliveryState: string
  repliedAt: string | null
}

function readTracker(): TrackerEntry[] {
  try {
    const p = path.join(process.cwd(), 'outreach', 'tracker.json')
    const parsed = JSON.parse(readFileSync(p, 'utf8'))
    return Array.isArray(parsed) ? parsed : []
  } catch {
    return []
  }
}

function outreachStats(): AdminStats['outreach'] {
  const entries = readTracker()
  const sentCounts = new Map<string, number>()
  let delivered = 0
  let repliedCount = 0
  for (const e of entries) {
    if (e.sentAt) sentCounts.set(dayKey(e.sentAt), (sentCounts.get(dayKey(e.sentAt)) ?? 0) + 1)
    if (e.deliveryState === 'delivered') delivered++
    if (e.repliedAt) repliedCount++
  }
  const sent = growthFrom(sentCounts)
  return {
    sent,
    delivered,
    replied: repliedCount,
    replyRatePct: delivered > 0 ? Math.round((repliedCount / delivered) * 1000) / 10 : null,
    daily14: sent.daily14,
  }
}

/** Sums a Growth's full daily series over an inclusive [from, to] range of
 *  YYYY-MM-DD dates. What the dashboard's custom-range filter calls. */
export function sumCustomRange(full: DailyPoint[], from: string, to: string): number {
  let total = 0
  for (const { date, count } of full) if (date >= from && date <= to) total += count
  return total
}

export async function loadAdminStats(): Promise<AdminStats> {
  const [{ visitors, pageviews, hourly24 }, { growth: reports, hidden, replied }] = await Promise.all([
    traffic(),
    reportGrowth(),
  ])
  return {
    ok: !!admin,
    visitors,
    pageviews,
    hourly24,
    reports,
    hidden,
    replied,
    outreach: outreachStats(),
  }
}
